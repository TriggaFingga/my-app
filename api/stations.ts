const CACHE_TTL_MS = 30 * 1000;
let cache: {key: string; expiresAt: number; data: Record<string, any>} | null = null;
const STREAM_PROBE_TIMEOUT_MS = 5000;
const MAX_PROBE_CANDIDATES = 300;

function mapStation(item: any, index: number) {
  return {
    id: String(item.stationuuid || `${item.name}-${index}`),
    name: item.name || 'Unknown Station',
    location: item.state || item.country || 'Unknown',
    country: item.country || 'Unknown',
    coordinates: [Number(item.longitude), Number(item.latitude)] as [number, number],
    streamUrl: item.url_resolved || item.url || '',
    genre: item.tags || 'Mixed',
    description: item.language ? `Language: ${item.language}` : 'Live radio stream',
    isPlayable: Number(item.lastcheckok) === 1,
    timezone: 'UTC',
    broadcastWindow: {start: '00:00', end: '23:59'},
  };
}

async function probeStream(url: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), STREAM_PROBE_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Range: 'bytes=0-512',
        'User-Agent': 'world-radio-slices/1.0',
      },
      signal: controller.signal,
      redirect: 'follow',
    });

    if (!response.ok) return false;

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('audio') || contentType.includes('ogg') || contentType.includes('mpegurl')) {
      return true;
    }

    // Some streams omit content-type; treat 2xx with body bytes as playable.
    const chunk = await response.arrayBuffer();
    return chunk.byteLength > 0;
  } catch (_error) {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({error: 'Method not allowed'});
  }

  const limit = Math.min(Math.max(Number(req.query?.limit) || 120, 40), 250);
  const mode = typeof req.query?.mode === 'string' ? req.query.mode : 'both';
  const country = typeof req.query?.country === 'string' ? req.query.country : '';
  const language = typeof req.query?.language === 'string' ? req.query.language : '';
  const tag = typeof req.query?.tag === 'string' ? req.query.tag : '';
  const offset =
    Number.isFinite(Number(req.query?.offset)) && Number(req.query?.offset) >= 0
      ? Number(req.query.offset)
      : Math.floor(Date.now() / 60_000) % 5000;

  const cacheKey = JSON.stringify({limit, mode, country, language, tag, offset});
  const now = Date.now();
  if (cache && cache.key === cacheKey && cache.expiresAt > now) {
    return res.status(200).json({...cache.data, cached: true});
  }

  try {
    const baseQuery = new URLSearchParams({
      hidebroken: 'true',
      has_geo_info: 'true',
      limit: String(limit),
    });
    if (country) baseQuery.set('country', country);
    if (language) baseQuery.set('language', language);
    if (tag) baseQuery.set('tag', tag);

    const queries = [
      {order: 'clickcount', reverse: 'true', offset},
      {order: 'votes', reverse: 'true', offset: offset + limit},
      {order: 'random', reverse: 'false', offset: offset + limit * 2},
    ].map((item) => {
      const q = new URLSearchParams(baseQuery);
      q.set('order', item.order);
      q.set('reverse', item.reverse);
      q.set('offset', String(item.offset));
      return q;
    });

    const twQuery = new URLSearchParams(baseQuery);
    twQuery.set('countrycode', 'TW');
    twQuery.set('order', 'clickcount');
    twQuery.set('reverse', 'true');
    twQuery.set('limit', String(Math.max(40, Math.floor(limit / 2))));
    twQuery.set('offset', '0');

    const [upstreamA, upstreamB, upstreamC, upstreamTW] = await Promise.all([
      fetch(`https://de1.api.radio-browser.info/json/stations/search?${queries[0].toString()}`, {method: 'GET'}),
      fetch(`https://de1.api.radio-browser.info/json/stations/search?${queries[1].toString()}`, {method: 'GET'}),
      fetch(`https://de1.api.radio-browser.info/json/stations/search?${queries[2].toString()}`, {method: 'GET'}),
      fetch(`https://de1.api.radio-browser.info/json/stations/search?${twQuery.toString()}`, {method: 'GET'}),
    ]);

    const [rawA, rawB, rawC, rawTW] = await Promise.all([
      upstreamA.json(),
      upstreamB.json(),
      upstreamC.json(),
      upstreamTW.json(),
    ]);

    if (
      !upstreamA.ok ||
      !upstreamB.ok ||
      !upstreamC.ok ||
      !upstreamTW.ok ||
      !Array.isArray(rawA) ||
      !Array.isArray(rawB) ||
      !Array.isArray(rawC) ||
      !Array.isArray(rawTW)
    ) {
      return res.status(502).json({error: 'Failed to fetch stations'});
    }

    const merged = [...rawTW, ...rawA, ...rawB, ...rawC];
    const seen = new Set<string>();

    const deduped = merged
      .filter((item: any) => item?.name && (item?.url_resolved || item?.url))
      .filter((item: any) => Number.isFinite(Number(item?.longitude)) && Number.isFinite(Number(item?.latitude)))
      .filter((item: any) => {
        const key = String(item.stationuuid || item.url_resolved || item.url);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

    const strictCandidates = deduped
      .filter((item: any) => Number(item?.lastcheckok) === 1)
      .filter((item: any) => Number(item?.bitrate || 0) >= 64)
      .slice(0, Math.min(limit * 3, MAX_PROBE_CANDIDATES));

    const probeResults = await Promise.all(
      strictCandidates.map(async (item: any) => ({
        item,
        ok: await probeStream(item.url_resolved || item.url),
      })),
    );

    const strictStations = probeResults
      .filter((entry) => entry.ok)
      .slice(0, limit)
      .map((entry, index) => mapStation(entry.item, index));

    const strictIds = new Set(strictStations.map((station) => station.id));

    const extendedStations = deduped
      .filter((item: any) => Number(item?.bitrate || 0) >= 24)
      .slice(0, Math.min(limit * 3, 400))
      .map((item, index) => {
        const station = mapStation(item, index);
        return {
          ...station,
          isPlayable: strictIds.has(station.id),
        };
      });

    const data =
      mode === 'strict' ? strictStations : mode === 'extended' ? extendedStations : strictStations;

    cache = {
      key: cacheKey,
      data: {
        data,
        strict: strictStations,
        extended: extendedStations,
      },
      expiresAt: now + CACHE_TTL_MS,
    };

    return res.status(200).json({
      data,
      strict: strictStations,
      extended: extendedStations,
      cached: false,
    });
  } catch (_error) {
    return res.status(500).json({error: 'Unexpected server error'});
  }
}
