const NOTION_SEARCH_URL = 'https://api.notion.com/v1/search';
const NOTION_VERSION = '2022-06-28';

function getPayload(body: unknown): {query?: string; page_size: number} {
  if (!body || typeof body !== 'object') {
    return {page_size: 10};
  }

  const query = (body as {query?: unknown}).query;
  const pageSize = (body as {page_size?: unknown}).page_size;

  const normalizedQuery = typeof query === 'string' && query.trim().length > 0 ? query.trim() : undefined;
  const normalizedPageSize = typeof pageSize === 'number' && Number.isInteger(pageSize)
    ? Math.min(Math.max(pageSize, 1), 20)
    : 10;

  return {query: normalizedQuery, page_size: normalizedPageSize};
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({error: 'Method not allowed'});
  }

  const notionApiKey = process.env.NOTION_API_KEY;
  if (!notionApiKey) {
    return res.status(500).json({error: 'Server misconfiguration: missing NOTION_API_KEY'});
  }

  const payload = getPayload(req.body);

  try {
    const upstream = await fetch(NOTION_SEARCH_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${notionApiKey}`,
        'Notion-Version': NOTION_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await upstream.json();

    if (!upstream.ok) {
      return res.status(upstream.status).json({error: 'Notion request failed'});
    }

    return res.status(200).json({data});
  } catch (_error) {
    return res.status(500).json({error: 'Unexpected server error'});
  }
}
