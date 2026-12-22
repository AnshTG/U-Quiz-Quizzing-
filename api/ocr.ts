import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  getOrderedCandidateModels,
  isTransientDemandError as sharedIsTransientDemandError,
  markModelRateLimited,
} from './_geminiModels.js';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '25mb',
    },
  },
};

export const maxDuration = 60;

let aiClient: GoogleGenAI | null = null;
function getAIClient(): GoogleGenAI {
  const possibleKeys = [
    process.env.GEMINI_API_KEY,
    process.env.API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.VITE_GEMINI_API_KEY,
  ].filter(Boolean);

  const apiKey = possibleKeys[0];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is required');
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: apiKey.trim(),
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

const isTransientDemandError = sharedIsTransientDemandError;

function formatGeminiHttpError(err: any, fallbackMessage: string): { status: number; message: string } {
  let rawMsg = String(err?.message || err || '').trim();
  let code = Number(err?.status || err?.code || err?.response?.status || 0);

  for (let depth = 0; depth < 3; depth++) {
    const jsonMatch = rawMsg.match(/\{[\s\S]*\}/);
    if (!jsonMatch) break;
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed?.error) {
        if (parsed.error.code && !code) code = Number(parsed.error.code);
        if (typeof parsed.error.message === 'string' && parsed.error.message.trim()) {
          rawMsg = parsed.error.message.trim();
          continue;
        }
      } else if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        if (parsed.code && !code) code = Number(parsed.code);
        rawMsg = parsed.message.trim();
        continue;
      }
    } catch {
      break;
    }
    break;
  }

  const lower = rawMsg.toLowerCase();
  if (
    code === 503 ||
    lower.includes('503') ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('spikes in demand')
  ) {
    return {
      status: 503,
      message: 'Error 503 (High Demand): Service is experiencing temporary high demand. Please retry in a few seconds.',
    };
  }
  if (code === 429 || lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Rate limit reached (Error 429). Please wait a moment and try again.',
    };
  }
  return {
    status: code >= 400 && code < 600 ? code : 500,
    message: rawMsg || fallbackMessage,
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
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
  }

  try {
    const body = await parseBody(req);
    const { imageBase64, mimeType = 'image/jpeg' } = body || {};
    if (!imageBase64) {
      return res.status(400).json({ error: 'Image base64 data is required for OCR transcription.' });
    }

    const ai = getAIClient();
    const cleanBase64 = imageBase64.replace(/^data:[a-zA-Z0-9/+-]+;base64,/, '');

    const ocrPrompt = `
You are a master handwriting recognition expert, paleographer, and academic OCR engine specialized in deciphering cursive handwriting, rapid lecture shorthand, printed textbooks, and scientific equations.
Analyze the entire image and extract a faithful, complete transcription of all handwritten and printed text ("transcribedText").

TEXT TRANSCRIPTION RULES:
- CURSIVE & SHORTHAND: Carefully disambiguate cursive letter pairs ('m' vs 'rn'/'nn', 'cl' vs 'd', 'u' vs 'v'/'w', 'a' vs 'o'/'u', 'b' vs 'l'/'f'). Preserve student abbreviations and margin notes faithfully.
- MATH FORMULAS: Convert all equations, powers, fractions, roots, and Greek symbols into clean standard LaTeX inside single dollar signs $...$ (e.g., $E = mc^2$, $\\frac{a}{b}$, $\\sqrt{x}$).
- CHEMISTRY: Format reactions and formulas with mhchem inside dollar signs (e.g., $\\ce{2H2 + O2 -> 2H2O}$, $\\ce{SO4^{2-}}$).
- STRUCTURE & LABELS: Preserve headings, bullet lists, numbered steps, table rows, and any textual annotations/labels clearly in reading order.
`.trim();

    const modelsToTry = getOrderedCandidateModels(['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
    let lastError: Error | null = null;
    let rawOutput = '';

    for (const model of modelsToTry) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: [
              {
                role: 'user',
                parts: [
                  { inlineData: { mimeType, data: cleanBase64 } },
                  { text: ocrPrompt },
                ],
              },
            ],
            config: {
              ...(model === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  transcribedText: { type: Type.STRING },
                },
                required: ['transcribedText'],
              },
            },
          });

          rawOutput = response.text || '';
          if (rawOutput) break;
          throw new Error(`Empty response from ${model}`);
        } catch (err: any) {
          lastError = err;
          markModelRateLimited(model, err);
          if (isTransientDemandError(err) && attempt < 2) {
            const jitter = Math.floor(Math.random() * 250);
            await new Promise((resolve) => setTimeout(resolve, 600 + jitter));
            continue;
          }
          break;
        }
      }
      if (rawOutput) break;
    }

    if (!rawOutput && lastError) {
      throw lastError;
    }

    let transcribedText = '';
    try {
      const cleanedJson = rawOutput
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanedJson);
      transcribedText = typeof parsed?.transcribedText === 'string' ? parsed.transcribedText : '';
    } catch {
      transcribedText = rawOutput;
    }

    const wordCount = transcribedText.trim().split(/\s+/).filter(Boolean).length;

    return res.status(200).json({
      transcribedText,
      wordCount,
      diagrams: [],
    });
  } catch (error: any) {
    console.error('OCR transcription error:', error);
    const formatted = formatGeminiHttpError(error, 'Failed to transcribe notes from image.');
    return res.status(formatted.status).json({
      error: formatted.message,
    });
  }
}
