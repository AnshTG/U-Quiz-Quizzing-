import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  getOrderedCandidateModels,
  isTransientDemandError as sharedIsTransientDemandError,
  markModelRateLimited,
} from './_geminiModels.js';
import { generateContextualFollowUps } from './_chatFollowups.js';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
};

export const maxDuration = 60;

function getAIClient(): { ai: GoogleGenAI; keyFound: boolean } {
  const possibleKeys: [string, string | undefined][] = [
    ['GEMINI_API_KEY', process.env.GEMINI_API_KEY],
    ['API_KEY', process.env.API_KEY],
    ['GOOGLE_API_KEY', process.env.GOOGLE_API_KEY],
    ['VITE_GEMINI_API_KEY', process.env.VITE_GEMINI_API_KEY],
    ['GOOGLE_GENAI_API_KEY', process.env.GOOGLE_GENAI_API_KEY],
    ['GEMINI_KEY', process.env.GEMINI_KEY],
  ];

  for (const [, key] of possibleKeys) {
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
      };
    }
  }

  return {
    ai: null as any,
    keyFound: false,
  };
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
      error: `Method ${req.method} Not Allowed. Expected POST request to /api/chat.`,
    });
  }

  try {
    const body = await parseBody(req);
    const { action, messages, classContext, subjectContext, syllabusYear = '2026-27', questionContext } = body || {};

    if (action === 'followups') {
      const { ai, keyFound } = getAIClient();
      if (!keyFound || !ai) {
        return res.status(200).json({ followUps: [], modelUsed: null });
      }
      const result = await generateContextualFollowUps(ai, {
        messages: Array.isArray(messages) ? messages : [],
        questionContext: questionContext || null,
        classContext,
        subjectContext,
      });
      return res.status(200).json(result);
    }

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Messages array is required' });
    }

    const { ai, keyFound } = getAIClient();
    if (!keyFound || !ai) {
      return res.status(500).json({
        error:
          'GEMINI_API_KEY environment variable is not configured on Vercel. Please add GEMINI_API_KEY to your Vercel Project Settings > Environment Variables, then redeploy.',
      });
    }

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
            const jitter = Math.floor(Math.random() * 250);
            await new Promise((resolve) => setTimeout(resolve, 600 + jitter));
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
      // Heuristic fallback ONLY when model omitted the TESTABLE tag
      const isGreeting = /^(hi|hello|hey|welcome|namaste|good\s+(morning|afternoon|evening)|sure|you'?re\s+welcome|no\s+problem|thanks|thank\s+you|glad\s+to\s+help|of\s+course)[\s!.,]/i.test(cleanReply.trim());
      const isClarification = cleanReply.length < 250 && /\?[\s]*$/.test(cleanReply.trim()) && /(which|what|tell me|let me know|would you like)\s+(grade|class|subject|chapter|topic|concept|doubt)/i.test(cleanReply);
      const hasAcademicSubjectContent = /(\b(formula|equation|theorem|definition|law|principle|property|reaction|force|energy|velocity|acceleration|current|voltage|resistance|acid|base|salt|cell|photosynthesis|fraction|geometry|trigonometry|calculus|mitosis|meiosis|osmosis|newton|pascal|ohm)\b|\\frac|\$|\bstep\s*1\b|\bdefinition\s*:|\bconcept\s*:)/i.test(cleanReply);
      const hasStructure = (cleanReply.includes('\n- ') || cleanReply.includes('\n* ') || cleanReply.includes('\n1. ')) && cleanReply.length >= 220;

      isTestable = !isGreeting && !isClarification && (hasAcademicSubjectContent || hasStructure) && cleanReply.length >= 180;
    }

    return res.status(200).json({ reply: cleanReply, isTestable });
  } catch (error: any) {
    console.error('Serverless Chat API error:', error);
    const formatted = formatGeminiHttpError(error, 'Failed to generate study tutor response.');
    return res.status(formatted.status).json({
      error: formatted.message,
    });
  }
}
