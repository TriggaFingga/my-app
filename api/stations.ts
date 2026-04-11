const CACHE_TTL_MS = 60 * 1000;
let cache: {key: string; expiresAt: number; data: any[]} | null = null;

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

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({error: 'Method not allowed'});
  }

  const limit = Math.min(Math.max(Number(req.query?.limit) || 80, 20), 200);
  const country = typeof req.query?.country === 'string' ? req.query.country : '';
  const language = typeof req.query?.language === 'string' ? req.query.language : '';
  const tag = typeof req.query?.tag === 'string' ? req.query.tag : '';
  const offset =
    Number.isFinite(Number(req.query?.offset)) && Number(req.query?.offset) >= 0
      ? Number(req.query.offset)
      : Math.floor(Date.now() / 60_000) % 5000;

  const cacheKey = JSON.stringify({limit, country, language, tag, offset});
  const now = Date.now();
  if (cache && cache.key === cacheKey && cache.expiresAt > now) {
    return res.status(200).json({data: cache.data, cached: true});
  }

  try {
    const query = new URLSearchParams({
      hidebroken: 'true',
      has_geo_info: 'true',
      order: 'clickcount',
      reverse: 'true',
      limit: String(limit),
      offset: String(offset),
    });
    if (country) query.set('country', country);
    if (language) query.set('language', language);
    if (tag) query.set('tag', tag);

    const secondQuery = new URLSearchParams(query);
    secondQuery.set('offset', String(offset + limit));

    const [upstreamA, upstreamB] = await Promise.all([
      fetch(`https://de1.api.radio-browser.info/json/stations/search?${query.toString()}`, {method: 'GET'}),
      fetch(`https://de1.api.radio-browser.info/json/stations/search?${secondQuery.toString()}`, {method: 'GET'}),
    ]);

    const [rawA, rawB] = await Promise.all([upstreamA.json(), upstreamB.json()]);

    if (!upstreamA.ok || !upstreamB.ok || !Array.isArray(rawA) || !Array.isArray(rawB)) {
      return res.status(502).json({error: 'Failed to fetch stations'});
    }

    const merged = [...rawA, ...rawB];
    const seen = new Set<string>();

    const filtered = merged
      .filter((item: any) => item?.name && (item?.url_resolved || item?.url))
      .filter((item: any) => Number(item?.lastcheckok) === 1)
      .filter((item: any) => Number.isFinite(Number(item?.longitude)) && Number.isFinite(Number(item?.latitude)))
      .filter((item: any) => {
        const key = String(item.stationuuid || item.url_resolved || item.url);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, limit)
      .map(mapStation);

    cache = {
      key: cacheKey,
      data: filtered,
      expiresAt: now + CACHE_TTL_MS,
    };

    return res.status(200).json({data: filtered, cached: false});
  } catch (_error) {
    return res.status(500).json({error: 'Unexpected server error'});
  }
}
