import { runCatalogSyncPipeline } from './_catalogSyncEngine.js';
import { isRateLimitError } from './_geminiModels.js';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
};

export const maxDuration = 60;

async function parseBody(req: any): Promise<any> {
  if (req.body) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch {
        return {};
      }
    }
    return req.body;
  }

  if (typeof req.on === 'function') {
    const buffers: any[] = [];
    return new Promise((resolve) => {
      req.on('data', (chunk: any) => buffers.push(chunk));
      req.on('end', () => {
        try {
          const raw = Buffer.concat(buffers).toString('utf-8');
          resolve(raw ? JSON.parse(raw) : {});
        } catch {
          resolve({});
        }
      });
      req.on('error', () => resolve({}));
    });
  }

  if (typeof req[Symbol.asyncIterator] === 'function') {
    const buffers: any[] = [];
    for await (const chunk of req) {
      buffers.push(chunk);
    }
    const raw = Buffer.concat(buffers).toString('utf-8');
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        return {};
      }
    }
  }

  return {};
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use GET or POST.' });
  }

  try {
    const body = req.method === 'POST' ? await parseBody(req) : {};
    const urlObj = new URL(req.url || '/api/catalog-sync', 'http://localhost');
    const queryClassRaw = urlObj.searchParams.get('class') || urlObj.searchParams.get('targetClass');
    const queryForce = urlObj.searchParams.get('force') === 'true';

    const targetClassRaw = body?.targetClass ?? queryClassRaw;
    const targetClass = targetClassRaw ? Number(targetClassRaw) : undefined;
    const force = Boolean(body?.force ?? queryForce);

    const catalogue = await runCatalogSyncPipeline({
      targetClass: targetClass && [9, 10, 11, 12].includes(targetClass) ? targetClass : undefined,
      force,
    });

    return res.status(200).json({
      success: true,
      catalogue,
    });
  } catch (error: any) {
    const isQuota = isRateLimitError(error);
    const status = isQuota ? 429 : 500;
    const message = isQuota
      ? 'Rate limit reached (Error 429). Please wait a moment and try again.'
      : error?.message || 'Catalog auto-sync failed.';
    console.error('[api/catalog-sync] Sync failed:', message);
    return res.status(status).json({
      success: false,
      error: message,
    });
  }
}
