const RADIO_BROWSER_URL =
  'https://de1.api.radio-browser.info/json/stations/search?hidebroken=true&has_geo_info=true&limit=120&order=clickcount&reverse=true';

const CACHE_TTL_MS = 60 * 1000;
let cache: {expiresAt: number; data: any[]} | null = null;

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

  const now = Date.now();
  if (cache && cache.expiresAt > now) {
    return res.status(200).json({data: cache.data, cached: true});
  }

  try {
    const upstream = await fetch(RADIO_BROWSER_URL, {method: 'GET'});
    const raw = await upstream.json();

    if (!upstream.ok || !Array.isArray(raw)) {
      return res.status(502).json({error: 'Failed to fetch stations'});
    }

    const filtered = raw
      .filter((item: any) => item?.name && (item?.url_resolved || item?.url))
      .filter((item: any) => Number(item?.lastcheckok) === 1)
      .filter((item: any) => Number.isFinite(Number(item?.longitude)) && Number.isFinite(Number(item?.latitude)))
      .slice(0, 80)
      .map(mapStation);

    cache = {
      data: filtered,
      expiresAt: now + CACHE_TTL_MS,
    };

    return res.status(200).json({data: filtered, cached: false});
  } catch (_error) {
    return res.status(500).json({error: 'Unexpected server error'});
  }
}
