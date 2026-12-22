import { GoogleGenAI } from '@google/genai';
import {
  formatGeminiHttpError,
  generateQuizQuestions,
  validateQuizConfig,
} from './_quizGenerator.js';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '25mb',
    },
  },
};

export const maxDuration = 60;

function getAIClient(): { ai: GoogleGenAI; keyFound: boolean; keySource: string } {
  const possibleKeys: [string, string | undefined][] = [
    ['GEMINI_API_KEY', process.env.GEMINI_API_KEY],
    ['API_KEY', process.env.API_KEY],
    ['GOOGLE_API_KEY', process.env.GOOGLE_API_KEY],
    ['VITE_GEMINI_API_KEY', process.env.VITE_GEMINI_API_KEY],
    ['GOOGLE_GENAI_API_KEY', process.env.GOOGLE_GENAI_API_KEY],
    ['GEMINI_KEY', process.env.GEMINI_KEY],
  ];

  for (const [source, key] of possibleKeys) {
    if (key && key.trim().length > 0) {
      return {
        ai: new GoogleGenAI({
          apiKey: key.trim(),
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        }),
        keyFound: true,
        keySource: source,
      };
    }
  }

  return {
    ai: null as any,
    keyFound: false,
    keySource: 'None',
  };
}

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
  // CORS Headers
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      error: `Method ${req.method} Not Allowed. Expected POST request to /api/generate-quiz.`,
    });
  }

  try {
    const body = await parseBody(req);
    const { config: quizConfig } = body || {};

    const validation = validateQuizConfig(quizConfig);
    if (!validation.valid) {
      return res.status(400).json({
        error: validation.error || 'Invalid quiz configuration provided.',
      });
    }

    const { ai, keyFound, keySource } = getAIClient();
    if (!keyFound || !ai) {
      return res.status(500).json({
        error:
          'GEMINI_API_KEY environment variable is not configured on Vercel. Please add GEMINI_API_KEY to your Vercel Project Settings > Environment Variables, then redeploy.',
      });
    }

    const questions = await generateQuizQuestions(ai, quizConfig);
    return res.status(200).json({
      questions,
      source: keySource,
    });
  } catch (error: any) {
    console.error('Serverless Quiz Generation Error:', error);
    const formatted = formatGeminiHttpError(error, 'Failed to generate assessment questions.');
    return res.status(formatted.status).json({
      error: formatted.message,
    });
  }
}
