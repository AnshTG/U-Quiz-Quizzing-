import type { IncomingMessage, ServerResponse } from 'http';
import express from 'express';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { scrapeWebpageFull } from './_webpageScraper';
import { runCatalogSyncPipeline } from './_catalogSyncEngine';
import diagramImageHandler from './diagram-image';
import { generateContextualFollowUps } from './_chatFollowups';
import {
  generateQuizQuestions,
  validateQuizConfig,
} from './_quizGenerator';
import {
  getOrderedCandidateModels,
  isTransientDemandError as sharedIsTransientDemandError,
  markModelRateLimited,
} from './_geminiModels';

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Enable full CORS & Preflight handling for Vercel
app.use((_req, res, next) => {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );
  if (_req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  next();
});

let aiClient: GoogleGenAI | null = null;

function getAIClient(): GoogleGenAI {
  const possibleKeys = [
    process.env.GEMINI_API_KEY,
    process.env.API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.VITE_GEMINI_API_KEY,
    process.env.GOOGLE_GENAI_API_KEY,
    process.env.GEMINI_KEY,
  ];
  const apiKey = possibleKeys.find((k) => k && k.trim().length > 0)?.trim();

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is not configured on Vercel. Please add GEMINI_API_KEY in your Vercel Project Settings > Environment Variables.');
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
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

// Health check endpoint (handles both /api/health and /health)
app.get(['/api/health', '/health'], (_req, res) => {
  res.json({ status: 'ok', domain: 'uquizzes.vercel.app', timestamp: Date.now() });
});

// Dedicated OCR Handwriting & Document Transcription Endpoint
app.post(['/api/ocr', '/ocr'], async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg' } = req.body || {};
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

    const ocrCandidateModels = getOrderedCandidateModels(['gemini-4-hydrogen', 'gemini-3.5-flash-lite']);
    let response: any = null;
    let lastOcrErr: any = null;

    for (const model of ocrCandidateModels) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          response = await ai.models.generateContent({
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
          if (response?.text) break;
          throw new Error(`Empty OCR response from ${model}`);
        } catch (mErr: any) {
          lastOcrErr = mErr;
          markModelRateLimited(model, mErr);
          if (isTransientDemandError(mErr) && attempt < 2) {
            await new Promise((r) => setTimeout(r, 600 + Math.floor(Math.random() * 250)));
            continue;
          }
          break;
        }
      }
      if (response?.text) break;
    }

    if (!response?.text) {
      throw lastOcrErr || new Error('Failed to transcribe notes from image');
    }

    let transcribedText = '';
    try {
      const cleanedJson = (response.text || '')
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanedJson);
      transcribedText = typeof parsed?.transcribedText === 'string' ? parsed.transcribedText : '';
    } catch {
      transcribedText = response.text || '';
    }

    const wordCount = transcribedText.trim().split(/\s+/).filter(Boolean).length;

    return res.json({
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
});

// Safe public internet image proxy endpoint (no AI diagram generation)
app.all(['/api/diagram-image', '/diagram-image'], (req, res) => diagramImageHandler(req, res));

// Dedicated Webpage Content Fetcher Endpoint
app.post(['/api/fetch-url', '/fetch-url'], async (req, res) => {
  try {
    const { url } = req.body || {};
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'A valid URL string is required.' });
    }

    let optionalAi: GoogleGenAI | null = null;
    try {
      optionalAi = getAIClient();
    } catch {
      optionalAi = null;
    }

    const result = await scrapeWebpageFull(url, { aiClient: optionalAi });
    if (!result.data) {
      return res.status(result.status || 400).json({
        error: result.error || 'Could not access webpage content.',
      });
    }

    return res.status(200).json(result.data);
  } catch (error: any) {
    console.error('Fetch URL error:', error);
    return res.status(500).json({
      error: error.message || 'Failed to fetch webpage content. You can also copy and paste the text directly.',
    });
  }
});

// Server-side Gemini Quiz Generation API (handles all route aliases)
app.post(['/api/generate-quiz', '/generate-quiz', '/api/quiz/generate', '/quiz/generate'], async (req, res) => {
  try {
    const { config } = req.body || {};
    const validation = validateQuizConfig(config);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error || 'Invalid quiz configuration provided.' });
    }

    const ai = getAIClient();
    const questions = await generateQuizQuestions(ai, config);
    return res.json({ questions });
  } catch (error: any) {
    console.error('Quiz Generation API error:', error);
    const formatted = formatGeminiHttpError(error, 'Failed to generate assessment questions.');
    return res.status(formatted.status).json({
      error: formatted.message,
    });
  }
});

// Gemini Chat Endpoint (handles all route aliases & action=followups)
app.post(['/api/chat', '/chat', '/api/gemini/chat', '/gemini/chat', '/api/ai/chat', '/ai/chat'], async (req, res) => {
  try {
    const { action, messages, classContext, subjectContext, syllabusYear = '2026-27', questionContext } = req.body;
    if (action === 'followups') {
      const ai = getAIClient();
      const result = await generateContextualFollowUps(ai, {
        messages: Array.isArray(messages) ? messages : [],
        questionContext: questionContext || null,
        classContext,
        subjectContext,
      });
      return res.json(result);
    }
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Messages array is required' });
    }

    const ai = getAIClient();
    const effectiveClass = (classContext && !classContext.toLowerCase().includes('all')) ? classContext : null;
    const effectiveSubject = (subjectContext && !subjectContext.toLowerCase().includes('all') && !subjectContext.toLowerCase().includes('general')) ? subjectContext : null;

    const qCtx = questionContext && typeof questionContext === 'object' ? questionContext : null;
    const questionFocusBlock = qCtx?.question
      ? `
      FOCUSED QUESTION DISCUSSION MODE (ACTIVE):
      The student is reviewing Question ${(Number(qCtx.questionIndex) || 0) + 1} from their quiz results and wants to discuss this specific question:
      - Question: ${String(qCtx.question || '').slice(0, 1000)}
      - Options: ${Array.isArray(qCtx.options) ? qCtx.options.map((o: any, i: number) => `${String.fromCharCode(65 + i)}) ${String(o)}`).join(' | ') : 'N/A'}
      - Correct Answer: ${String(qCtx.correctAnswer || '').slice(0, 400)}
      - Student's Selected Answer: ${qCtx.userAnswer ? String(qCtx.userAnswer).slice(0, 400) : 'Skipped / Not Answered'}
      - Existing Rationale: ${String(qCtx.explanation || '').slice(0, 1200)}
      ${qCtx.subject ? `- Subject: ${String(qCtx.subject)}` : ''}
      ${qCtx.className ? `- Class/Level: ${String(qCtx.className)}` : ''}

      DISCUSSION GUIDELINES:
      - Directly address THIS exact question, explain why the correct option works, and clarify why any mistaken choice fails.
      - Keep explanations intuitive, structured, and responsive to every follow-up doubt about this question.
      `
      : '';

    const systemInstruction = `
      You are the official U-Quiz NCERT Study Tutor and Academic Mentor, aligned with the latest ${syllabusYear} NCF-SE and NCERT curriculum across all Grades (Classes 1 to 12).
      ${effectiveClass ? `Student Target Grade: ${effectiveClass}.` : 'Scope: All NCERT Grades (Classes 1 to 12). Do NOT assume any specific grade unless asked by the student. Adapt explanations to whichever grade or concept the student asks about.'}
      ${effectiveSubject ? `Subject Focus: ${effectiveSubject}.` : 'Subject: Open academic inquiry across all NCERT subjects (Mathematics, Science, Social Sciences, Languages, and Senior Electives).'}
      ${questionFocusBlock}
      
      CHAT FORMATTING GUIDELINES (CRITICAL):
      - Format your response cleanly like an expert human tutor chatting with a student.
      - Use concise paragraphs and clean bullet points for steps and explanations.
      - Highlight key terms, laws, formulas, and textbook definitions using **bold text**.
      - For mathematical formulas and scientific notations, use clean readable formats (e.g. 1/2, x^2, H2O, or standard LaTeX $...$ for complex symbols).
      - Keep explanations engaging, direct, and structured.
      - Provide step-by-step solutions for numerical problems.

      ACADEMIC TESTABILITY ASSESSMENT (CRITICAL MANDATE):
      At the very end of your response, on a clean new line, evaluate whether your response explains an academic concept, rule, formula, process, theorem, or fact suitable for testing the student's understanding with practice quiz questions.
      - If your response teaches or explains substantive academic concepts suitable for testing: append <!-- TESTABLE: true -->
      - If your response is NOT suitable for a test (e.g. a greeting, pleasantry, clarification question, meta-discussion, brief acknowledgment, or general study advice without specific testable facts): append <!-- TESTABLE: false -->
    `.trim();

    const formattedContents = messages.map((m: any) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: m.content || '' }],
    }));

    const modelsToTry = getOrderedCandidateModels([
      'gemini-4-hydrogen',
      'gemini-3.5-flash-lite',
    ]);

    let response: any = null;
    let lastErr: any = null;

    for (const model of modelsToTry) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          response = await ai.models.generateContent({
            model,
            contents: formattedContents,
            config: {
              ...(model === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              systemInstruction,
            },
          });
          if (response && response.text) {
            break;
          }
          throw new Error(`Empty response from ${model}`);
        } catch (err: any) {
          lastErr = err;
          markModelRateLimited(model, err);
          if (isTransientDemandError(err) && attempt < 2) {
            await new Promise((r) => setTimeout(r, 600 + Math.floor(Math.random() * 250)));
            continue;
          }
          break;
        }
      }
      if (response && response.text) break;
    }

    if (!response || !response.text) {
      throw lastErr || new Error('Empty response from study mentor.');
    }

    const rawText = response.text || '';
    const testableMatch = rawText.match(/<!--\s*TESTABLE:\s*(true|false)\s*-->/i);
    let isTestable = false;
    let cleanReply = rawText;

    if (testableMatch) {
      isTestable = testableMatch[1].toLowerCase() === 'true';
      cleanReply = rawText.replace(/<!--\s*TESTABLE:\s*(true|false)\s*-->/gi, '').trim();
    } else {
      const isGreeting = /^(hi|hello|hey|welcome|good\s+(morning|afternoon|evening)|sure|you'?re\s+welcome|no\s+problem|thanks|thank\s+you|glad\s+to\s+help|of\s+course)[\s!.,]/i.test(cleanReply.trim());
      const isClarification = cleanReply.length < 250 && /\?[\s]*$/.test(cleanReply.trim()) && /(which|what|tell me|let me know|would you like)\s+(grade|class|subject|chapter|topic|concept|doubt)/i.test(cleanReply);
      const hasAcademicContent = /(\b(formula|equation|theorem|definition|law|principle|property|reaction|force|energy|velocity|acceleration|current|voltage|resistance|acid|base|salt|cell|photosynthesis|fraction|geometry|trigonometry|calculus|mitosis|meiosis|osmosis|newton|pascal|ohm)\b|\\frac|\$|\bstep\s*1\b|\bdefinition\s*:|\bconcept\s*:)/i.test(cleanReply);
      const hasStructure = (cleanReply.includes('\n- ') || cleanReply.includes('\n* ') || cleanReply.includes('\n1. ')) && cleanReply.length >= 220;

      isTestable = !isGreeting && !isClarification && (hasAcademicContent || hasStructure) && cleanReply.length >= 180;
    }

    return res.json({ reply: cleanReply, isTestable });
  } catch (error: any) {
    console.error('Gemini Chat API error:', error);
    const formatted = formatGeminiHttpError(error, 'Failed to generate study tutor response.');
    return res.status(formatted.status).json({
      error: formatted.message,
    });
  }
});

// Admin Password Verification (handles all route aliases)
app.post(['/api/admin/verify', '/admin/verify'], (req, res) => {
  try {
    const { password } = req.body || {};
    if (!password || typeof password !== 'string') {
      return res.status(400).json({ success: false, error: 'Password is required' });
    }

    const cleanInput = password.trim().replace(/[:\s-]/g, '').toLowerCase();
    if (!cleanInput) {
      return res.status(400).json({ success: false, error: 'Password cannot be empty' });
    }

    const now = Date.now();
    let isMatch = false;

    for (const offset of [-60000, 0, 60000]) {
      const istMs = (now + offset) + (5.5 * 3600 * 1000);
      const istDate = new Date(istMs);

      const hours24 = istDate.getUTCHours();
      const hours12 = hours24 % 12 || 12;
      const mins = istDate.getUTCMinutes();

      const mm = String(mins).padStart(2, '0');
      const hh24 = String(hours24).padStart(2, '0');
      const hh12 = String(hours12).padStart(2, '0');

      const candidates = [
        `${hh24}${mm}`,
        `${hours24}${mm}`,
        `${hh12}${mm}`,
        `${hours12}${mm}`,
      ];

      if (candidates.includes(cleanInput)) {
        isMatch = true;
        break;
      }
    }

    if (isMatch) {
      return res.json({ success: true });
    } else {
      return res.status(401).json({ success: false, error: 'Incorrect administrator password.' });
    }
  } catch (err: any) {
    return res.status(500).json({ success: false, error: 'Verification service error' });
  }
});

// Class 9-12 NCERT Catalogue Bot Sync Endpoint
app.all(['/api/catalog-sync', '/catalog-sync'], async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed. Use GET or POST.' });
  }
  try {
    const qClass = req.query?.class || req.query?.targetClass;
    const bClass = (req.body as any)?.targetClass;
    const targetClassNum = Number(bClass ?? qClass);
    const force = Boolean((req.body as any)?.force ?? req.query?.force === 'true');

    const catalogue = await runCatalogSyncPipeline({
      targetClass: [9, 10, 11, 12].includes(targetClassNum) ? targetClassNum : undefined,
      force,
    });
    return res.status(200).json({ success: true, catalogue });
  } catch (err: any) {
    const formatted = formatGeminiHttpError(err, 'Failed to sync Class 9-12 catalogue.');
    console.error('[api/index catalog-sync] Error:', formatted.message);
    return res.status(formatted.status).json({
      success: false,
      error: formatted.message,
    });
  }
});

export const config = {
  api: {
    bodyParser: false,
  },
};

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return app(req, res);
}
