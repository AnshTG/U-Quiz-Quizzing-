export const config = {
  api: {
    bodyParser: {
      sizeLimit: '1mb',
    },
  },
};

export const maxDuration = 30;

function isSafePublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const h = parsed.hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '0.0.0.0' ||
      h === '::1' ||
      h === '[::1]' ||
      h === '169.254.169.254' ||
      h.endsWith('.internal') ||
      h.endsWith('.local') ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h) ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(h) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(h) ||
      /^\d+$/.test(h) ||
      /^0x[0-9a-f]+$/i.test(h)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Pure SSRF-safe same-origin proxy for verified public internet images
 * attached to questions (zero AI image/SVG generation).
 */
export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Content-Type'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(410).json({
      error: 'Legacy AI diagram generation has been removed. Only GET ?proxyUrl=... is supported for verified internet images.',
    });
  }

  let rawProxyUrl = typeof req.query?.proxyUrl === 'string' ? req.query.proxyUrl.trim() : '';
  if (!rawProxyUrl && typeof req.url === 'string') {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      rawProxyUrl = (parsed.searchParams.get('proxyUrl') || '').trim();
    } catch {
      // ignore URL parse error
    }
  }

  if (!rawProxyUrl || !isSafePublicUrl(rawProxyUrl)) {
    return res.status(400).json({ error: 'Valid public proxyUrl parameter is required.' });
  }

  try {
    const imgRes = await fetch(rawProxyUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; UQuizImageProxy/1.0; +https://uquizzes.vercel.app)',
        Accept: 'image/webp,image/png,image/jpeg,image/gif,image/*,*/*;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(9000),
    });

    if (!imgRes.ok) {
      return res.status(502).json({ error: `Upstream returned HTTP ${imgRes.status}` });
    }

    const ct = (imgRes.headers.get('content-type') || '').toLowerCase();
    if (!ct.startsWith('image/')) {
      return res.status(415).json({ error: 'Target URL did not return a valid image content type.' });
    }

    const arrayBuf = await imgRes.arrayBuffer();
    if (arrayBuf.byteLength > 4 * 1024 * 1024 || arrayBuf.byteLength < 300) {
      return res.status(413).json({ error: 'Proxied image size outside permitted bounds.' });
    }

    res.setHeader('Content-Type', ct);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(Buffer.from(arrayBuf));
  } catch (err: any) {
    return res.status(502).json({ error: err?.message || 'Failed to proxy internet image' });
  }
}
