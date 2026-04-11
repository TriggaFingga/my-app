const PROBE_TIMEOUT_MS = 3000;

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_error) {
    return false;
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({error: 'Method not allowed'});
  }

  const url = req.body?.url;
  if (typeof url !== 'string' || !isHttpUrl(url)) {
    return res.status(400).json({error: 'Invalid stream URL'});
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

  try {
    const upstream = await fetch(url, {
      method: 'GET',
      headers: {
        Range: 'bytes=0-512',
        'User-Agent': 'world-radio-slices/1.0',
      },
      signal: controller.signal,
      redirect: 'follow',
    });

    if (!upstream.ok) {
      return res.status(200).json({ok: false});
    }

    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('audio') || contentType.includes('ogg') || contentType.includes('mpegurl')) {
      return res.status(200).json({ok: true});
    }

    const chunk = await upstream.arrayBuffer();
    return res.status(200).json({ok: chunk.byteLength > 0});
  } catch (_error) {
    return res.status(200).json({ok: false});
  } finally {
    clearTimeout(timeout);
  }
}

