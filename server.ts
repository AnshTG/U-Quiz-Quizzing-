import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import diagramImageHandler from "./api/diagram-image";
import { scrapeWebpageFull } from "./api/_webpageScraper";
import { runCatalogSyncPipeline } from "./api/_catalogSyncEngine";
import {
  generateQuizQuestions,
  validateQuizConfig,
} from "./api/_quizGenerator";
import { generateContextualFollowUps } from "./api/_chatFollowups";
import {
  getOrderedCandidateModels,
  isTransientDemandError as sharedIsTransientDemandError,
  markModelRateLimited,
} from "./api/_geminiModels";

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
    throw new Error("GEMINI_API_KEY environment variable is required");
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

const isTransientDemandError = sharedIsTransientDemandError;

function formatGeminiHttpError(err: any, fallbackMessage: string): { status: number; message: string } {
  let rawMsg = String(err?.message || err || "").trim();
  let code = Number(err?.status || err?.code || err?.response?.status || 0);

  for (let depth = 0; depth < 3; depth++) {
    const jsonMatch = rawMsg.match(/\{[\s\S]*\}/);
    if (!jsonMatch) break;
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed?.error) {
        if (parsed.error.code && !code) code = Number(parsed.error.code);
        if (typeof parsed.error.message === "string" && parsed.error.message.trim()) {
          rawMsg = parsed.error.message.trim();
          continue;
        }
      } else if (typeof parsed?.message === "string" && parsed.message.trim()) {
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
    lower.includes("503") ||
    lower.includes("high demand") ||
    lower.includes("unavailable") ||
    lower.includes("overloaded") ||
    lower.includes("spikes in demand")
  ) {
    return {
      status: 503,
      message: "Error 503 (High Demand): Service is experiencing temporary high demand. Please retry in a few seconds.",
    };
  }
  if (code === 429 || lower.includes("429") || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return {
      status: 429,
      message: "Rate limit reached (Error 429). Please wait a moment and try again.",
    };
  }
  return {
    status: code >= 400 && code < 600 ? code : 500,
    message: rawMsg || fallbackMessage,
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  // Health check endpoint
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Dedicated OCR Handwriting & Document Transcription Endpoint
  app.post(["/api/ocr", "/ocr"], async (req, res) => {
    try {
      const { imageBase64, mimeType = "image/jpeg" } = req.body;
      if (!imageBase64) {
        return res.status(400).json({ error: "Image base64 data is required for OCR transcription." });
      }

      const ai = getAIClient();
      const cleanBase64 = imageBase64.replace(/^data:[a-zA-Z0-9/+-]+;base64,/, "");

      const ocrPrompt = `
You are a master handwriting recognition expert, paleographer, and academic OCR engine specialized in deciphering cursive handwriting, rapid lecture shorthand, printed textbooks, and scientific equations.
Analyze the entire image and extract a faithful, complete transcription of all handwritten and printed text ("transcribedText").

TEXT TRANSCRIPTION RULES:
- CURSIVE & SHORTHAND: Carefully disambiguate cursive letter pairs ('m' vs 'rn'/'nn', 'cl' vs 'd', 'u' vs 'v'/'w', 'a' vs 'o'/'u', 'b' vs 'l'/'f'). Preserve student abbreviations and margin notes faithfully.
- MATH FORMULAS: Convert all equations, powers, fractions, roots, and Greek symbols into clean standard LaTeX inside single dollar signs $...$ (e.g., $E = mc^2$, $\\frac{a}{b}$, $\\sqrt{x}$).
- CHEMISTRY: Format reactions and formulas with mhchem inside dollar signs (e.g., $\\ce{2H2 + O2 -> 2H2O}$, $\\ce{SO4^{2-}}$).
- STRUCTURE & LABELS: Preserve headings, bullet lists, numbered steps, table rows, and any textual annotations/labels clearly in reading order.
`.trim();

      const ocrCandidateModels = getOrderedCandidateModels(["gemini-4-hydrogen", "gemini-3.5-flash-lite"]);
      let response: any = null;
      let lastOcrErr: any = null;

      for (const model of ocrCandidateModels) {
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            response = await ai.models.generateContent({
              model,
              contents: [
                {
                  role: "user",
                  parts: [
                    { inlineData: { mimeType, data: cleanBase64 } },
                    { text: ocrPrompt },
                  ],
                },
              ],
              config: {
                ...(model === "gemini-4-hydrogen"
                  ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                  : {}),
                responseMimeType: "application/json",
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    transcribedText: { type: Type.STRING },
                  },
                  required: ["transcribedText"],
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
        throw lastOcrErr || new Error("Failed to transcribe notes from image");
      }

      let transcribedText = "";
      try {
        const cleanedJson = (response.text || "")
          .replace(/^```json\s*/i, "")
          .replace(/```$/i, "")
          .trim();
        const parsed = JSON.parse(cleanedJson);
        transcribedText = typeof parsed?.transcribedText === "string" ? parsed.transcribedText : "";
      } catch {
        transcribedText = response.text || "";
      }

      const wordCount = transcribedText.trim().split(/\s+/).filter(Boolean).length;

      return res.json({
        transcribedText,
        wordCount,
        diagrams: [],
      });
    } catch (error: any) {
      console.error("OCR transcription error:", error);
      const formatted = formatGeminiHttpError(error, "Failed to transcribe notes from image.");
      return res.status(formatted.status).json({
        error: formatted.message,
      });
    }
  });

  // Dedicated AI Search-Grounded Diagram Link Resolver + Image Proxy Endpoint
  app.all(["/api/diagram-image", "/diagram-image"], (req, res) => diagramImageHandler(req, res));

  // Dedicated Webpage Content Fetcher Endpoint (returns complete sanitized HTML + clean study text)
  app.post(["/api/fetch-url", "/api/fetch-url/", "/fetch-url", "/fetch-url/"], async (req, res) => {
    try {
      const { url } = req.body || {};
      if (!url || typeof url !== "string") {
        return res.status(400).json({ error: "A valid URL string is required." });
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
          error: result.error || "Could not access webpage content.",
        });
      }

      return res.status(200).json(result.data);
    } catch (error: any) {
      console.error("Fetch URL error:", error);
      return res.status(500).json({
        error: error.message || "Failed to access webpage content. You can also copy and paste the text directly.",
      });
    }
  });

  // Server-side Gemini Quiz Generation API
  app.post(["/api/generate-quiz", "/api/generate-quiz/", "/generate-quiz", "/generate-quiz/"], async (req, res) => {
    try {
      const { config } = req.body || {};
      const validation = validateQuizConfig(config);
      if (!validation.valid) {
        return res.status(400).json({ error: validation.error || "Invalid quiz configuration provided." });
      }

      const ai = getAIClient();
      const questions = await generateQuizQuestions(ai, config);
      return res.json({ questions });
    } catch (error: any) {
      console.error("Quiz generation error:", error);
      const formatted = formatGeminiHttpError(error, "Failed to generate quiz questions.");
      return res.status(formatted.status).json({
        error: formatted.message,
      });
    }
  });

  // Server-side Gemini AI Study Tutor Chat API (supports action=followups)
  app.post(["/api/gemini/chat", "/api/chat", "/gemini/chat", "/chat"], async (req, res) => {
    try {
      const { action, messages, classContext, subjectContext, syllabusYear = "2026-27", questionContext } = req.body;

      if (action === "followups") {
        const ai = getAIClient();
        const result = await generateContextualFollowUps(ai, {
          messages: Array.isArray(messages) ? messages : [],
          questionContext: questionContext || null,
          classContext,
          subjectContext,
        });
        return res.json(result);
      }

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: "A non-empty messages array is required." });
      }

      const ai = getAIClient();

      const effectiveClass = (classContext && !classContext.toLowerCase().includes("all")) ? classContext : null;
      const effectiveSubject = (subjectContext && !subjectContext.toLowerCase().includes("all") && !subjectContext.toLowerCase().includes("general")) ? subjectContext : null;

      const qCtx = questionContext && typeof questionContext === "object" ? questionContext : null;
      const questionFocusBlock = qCtx?.question
        ? `
        FOCUSED QUESTION DISCUSSION MODE (ACTIVE):
        The student is reviewing Question ${(Number(qCtx.questionIndex) || 0) + 1} from their quiz results and wants to discuss this specific question:
        - Question: ${String(qCtx.question || "").slice(0, 1000)}
        - Options: ${Array.isArray(qCtx.options) ? qCtx.options.map((o: any, i: number) => `${String.fromCharCode(65 + i)}) ${String(o)}`).join(" | ") : "N/A"}
        - Correct Answer: ${String(qCtx.correctAnswer || "").slice(0, 400)}
        - Student's Selected Answer: ${qCtx.userAnswer ? String(qCtx.userAnswer).slice(0, 400) : "Skipped / Not Answered"}
        - Existing Rationale: ${String(qCtx.explanation || "").slice(0, 1200)}
        ${qCtx.subject ? `- Subject: ${String(qCtx.subject)}` : ""}
        ${qCtx.className ? `- Class/Level: ${String(qCtx.className)}` : ""}

        DISCUSSION GUIDELINES:
        - Directly address THIS exact question, explain why the correct option works, and clarify why any mistaken choice fails.
        - Keep explanations intuitive, structured, and responsive to every follow-up doubt about this question.
        `
        : "";

      const systemInstruction = `
        You are the official U-Quiz NCERT Study Tutor and Academic Mentor, aligned with the latest ${syllabusYear} NCF-SE and NCERT curriculum across all Grades (Classes 1 to 12).
        ${effectiveClass ? `Student Target Grade: ${effectiveClass}.` : "Scope: All NCERT Grades (Classes 1 to 12). Do NOT assume any specific grade unless asked by the student. Adapt explanations to whichever grade or concept the student asks about."}
        ${effectiveSubject ? `Subject Focus: ${effectiveSubject}.` : "Subject: Open academic inquiry across all NCERT subjects (Mathematics, Science, Social Sciences, Languages, and Senior Electives)."}
        ${questionFocusBlock}
        
        CHAT FORMATTING GUIDELINES (CRITICAL):
        - Format your response cleanly like an expert human tutor chatting with a student.
        - Use concise paragraphs and clean bullet points for steps and explanations.
        - Highlight key terms, laws, formulas, and textbook definitions using **bold text**.
        - For mathematical formulas and scientific notations, use clean readable formats (e.g. 1/2, x^2, H2O, or standard LaTeX $...$ for complex symbols).
        - Keep explanations engaging, direct, and structured. Avoid unnecessary conversational filler or overly long introductions.
        - Provide step-by-step solutions for numerical problems with clearly numbered steps.
        - When relevant, include a brief mnemonic, NCERT textbook activity reference, or practical memory tip.

        ACADEMIC TESTABILITY ASSESSMENT (CRITICAL MANDATE):
        At the very end of your response, on a clean new line, evaluate whether your response explains an academic concept, rule, formula, process, theorem, or fact suitable for testing the student's understanding with practice quiz questions.
        - If your response teaches or explains substantive academic concepts suitable for testing: append <!-- TESTABLE: true -->
        - If your response is NOT suitable for a test (e.g. a greeting, pleasantry, clarification question, meta-discussion, brief acknowledgment, or general study advice without specific testable facts): append <!-- TESTABLE: false -->
      `.trim();

      // Prepare contents history
      const formattedContents = messages.map((m: any) => ({
        role: m.role === "model" ? "model" : "user",
        parts: [{ text: m.content || "" }]
      }));

      const generateChatResponse = async (modelName: string) => {
        return await ai.models.generateContent({
          model: modelName,
          contents: formattedContents,
          config: {
            ...(modelName === "gemini-4-hydrogen"
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction,
          },
        });
      };

      let response: any = null;
      let lastChatErr: any = null;
      const chatCandidateModels = getOrderedCandidateModels(["gemini-4-hydrogen", "gemini-3.5-flash-lite"]);

      for (const model of chatCandidateModels) {
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            response = await generateChatResponse(model);
            if (response?.text) break;
            throw new Error(`Empty response from ${model}`);
          } catch (err: any) {
            lastChatErr = err;
            markModelRateLimited(model, err);
            if (isTransientDemandError(err) && attempt < 2) {
              await new Promise((r) => setTimeout(r, 600 + Math.floor(Math.random() * 250)));
              continue;
            }
            break;
          }
        }
        if (response?.text) break;
      }

      if (!response?.text) {
        throw lastChatErr || new Error("Failed to generate study tutor response.");
      }

      const rawText = response.text || "I apologize, but I could not generate a response. Please try rephrasing your question.";
      const testableMatch = rawText.match(/<!--\s*TESTABLE:\s*(true|false)\s*-->/i);
      let isTestable = false;
      let cleanReply = rawText;

      if (testableMatch) {
        isTestable = testableMatch[1].toLowerCase() === 'true';
        cleanReply = rawText.replace(/<!--\s*TESTABLE:\s*(true|false)\s*-->/gi, '').trim();
      } else {
        // Heuristic fallback ONLY when model omitted the TESTABLE tag
        const isGreeting = /^(hi|hello|hey|welcome|namaste|good\s+(morning|afternoon|evening)|sure|you'?re\s+welcome|no\s+problem|thanks|thank\s+you)[\s!.]*$/i.test(cleanReply.trim());
        const isClarification = cleanReply.length < 200 && /\?[\s]*$/.test(cleanReply.trim()) && /(which|what|tell me|let me know)\s+(grade|class|subject|chapter|topic)/i.test(cleanReply);
        const hasAcademicSubjectContent = /(\b(formula|equation|theorem|definition|law|principle|property|reaction|force|energy|velocity|current|acid|base|cell|photosynthesis|fraction|geometry|trigonometry)\b|\\frac|\$|\bstep\s*1\b)/i.test(cleanReply);
        const hasStructure = (cleanReply.includes('\n- ') || cleanReply.includes('\n1. ')) && cleanReply.length > 140;

        isTestable = !isGreeting && !isClarification && (hasAcademicSubjectContent || hasStructure) && cleanReply.length >= 120;
      }

      return res.json({ reply: cleanReply, isTestable });
    } catch (error: any) {
      console.error("Gemini Chat API error:", error);
      const formatted = formatGeminiHttpError(error, "Failed to generate study tutor response.");
      return res.status(formatted.status).json({
        error: formatted.message,
      });
    }
  });

  // In-memory rate limiting map for admin verification endpoint
  const adminVerifyAttempts = new Map<string, { count: number; lockUntil: number }>();

  // Admin Portal Real-time GMT+5:30 Password Verification with Brute-Force Rate Limiting
  app.post("/api/admin/verify", (req, res) => {
    try {
      // Extract client IP
      const clientIp = (req.headers["x-forwarded-for"] as string || req.socket.remoteAddress || "unknown")
        .split(",")[0].trim();

      const now = Date.now();
      const existing = adminVerifyAttempts.get(clientIp);

      if (existing && existing.lockUntil > now) {
        const remainingSec = Math.ceil((existing.lockUntil - now) / 1000);
        return res.status(429).json({
          success: false,
          error: `Too many failed admin authentication attempts. Security cooldown active for ${remainingSec}s.`,
          retryAfter: remainingSec
        });
      }

      const { password } = req.body || {};
      if (!password || typeof password !== "string") {
        return res.status(400).json({ success: false, error: "Password is required" });
      }

      const cleanInput = password.trim().replace(/[:\s-]/g, "").toLowerCase();
      if (!cleanInput) {
        return res.status(400).json({ success: false, error: "Password cannot be empty" });
      }

      let isMatch = false;

      // Check current IST (GMT+5:30) with a ±60s clock skew tolerance window
      for (const offset of [-60000, 0, 60000]) {
        const istMs = (now + offset) + (5.5 * 3600 * 1000);
        const istDate = new Date(istMs);

        const hours24 = istDate.getUTCHours();
        const hours12 = hours24 % 12 || 12;
        const mins = istDate.getUTCMinutes();

        const mm = String(mins).padStart(2, "0");
        const hh24 = String(hours24).padStart(2, "0");
        const hh12 = String(hours12).padStart(2, "0");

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
        // Clear failed attempts on successful verification
        adminVerifyAttempts.delete(clientIp);
        return res.json({ success: true });
      } else {
        const currentCount = ((existing && existing.lockUntil <= now) ? existing.count : 0) + 1;
        const maxAttempts = 5;
        if (currentCount >= maxAttempts) {
          adminVerifyAttempts.set(clientIp, { count: currentCount, lockUntil: now + 300000 });
          console.warn(`[SECURITY ALERT] Admin portal brute force cooldown triggered for IP ${clientIp} after ${currentCount} failures.`);
          return res.status(429).json({
            success: false,
            error: "Too many failed attempts. Admin gateway locked for 5 minutes.",
            retryAfter: 300
          });
        } else {
          adminVerifyAttempts.set(clientIp, { count: currentCount, lockUntil: 0 });
          return res.status(401).json({
            success: false,
            error: `Incorrect administrator password. (${maxAttempts - currentCount} attempts remaining before cooldown)`
          });
        }
      }
    } catch (err: any) {
      return res.status(500).json({ success: false, error: "Verification service error" });
    }
  });

  // Class 9-12 NCERT Catalogue Monthly Bot Sync (ncert-books.vercel.app -> Gemini JSON DB)
  app.all(["/api/catalog-sync", "/catalog-sync"], async (req, res) => {
    if (req.method !== "GET" && req.method !== "POST") {
      return res.status(405).json({ success: false, error: "Method Not Allowed. Use GET or POST." });
    }
    try {
      const qClass = req.query?.class || req.query?.targetClass;
      const bClass = (req.body as any)?.targetClass;
      const targetClassNum = Number(bClass ?? qClass);
      const force = Boolean((req.body as any)?.force ?? req.query?.force === "true");

      const catalogue = await runCatalogSyncPipeline({
        targetClass: [9, 10, 11, 12].includes(targetClassNum) ? targetClassNum : undefined,
        force,
      });

      return res.status(200).json({ success: true, catalogue });
    } catch (err: any) {
      const formatted = formatGeminiHttpError(err, "Failed to sync Class 9-12 catalogue.");
      console.error("[catalog-sync] Error:", formatted.message);
      return res.status(formatted.status).json({
        success: false,
        error: formatted.message,
      });
    }
  });

  // Search Engine Crawling & Discovery Routes
  app.get("/robots.txt", (_req, res) => {
    res.type("text/plain").send(`User-agent: *
Allow: /

Sitemap: https://uquizzes.vercel.app/sitemap.xml
`);
  });

  app.get("/sitemap.xml", (_req, res) => {
    res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://uquizzes.vercel.app/</loc>
    <lastmod>2026-09-03</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>https://uquizzes.vercel.app/curriculum</loc>
    <lastmod>2026-09-03</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>https://uquizzes.vercel.app/class-9-12</loc>
    <lastmod>2026-09-15</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>https://uquizzes.vercel.app/results</loc>
    <lastmod>2026-09-05</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
  </url>
  <url>
    <loc>https://uquizzes.vercel.app/guide</loc>
    <lastmod>2026-09-03</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://uquizzes.vercel.app/login</loc>
    <lastmod>2026-09-03</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://uquizzes.vercel.app/about</loc>
    <lastmod>2026-09-03</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
</urlset>`);
  });

  // Never fall through unmatched API routes or bare API aliases to HTML SPA/Vite fallbacks
  app.all("/api/*all", (_req, res) => {
    return res.status(404).json({ error: "API endpoint not found." });
  });
  app.all(
    [
      "/generate-quiz",
      "/generate-quiz/",
      "/ocr",
      "/ocr/",
      "/diagram-image",
      "/diagram-image/",
      "/fetch-url",
      "/fetch-url/",
      "/chat",
      "/chat/",
      "/gemini/chat",
      "/gemini/chat/",
      "/quiz/generate",
      "/quiz/generate/",
      "/catalog-sync",
      "/catalog-sync/",
    ],
    (req, res) => {
      return res.status(405).json({
        error: `Method ${req.method} is not allowed for API endpoint ${req.path}.`,
      });
    }
  );

  // Ensure middleware/body-parser errors on API routes return JSON rather than HTML
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!err) return next();
    const isApiReq =
      req.path.startsWith("/api/") ||
      ["/generate-quiz", "/ocr", "/diagram-image", "/fetch-url", "/chat", "/gemini/chat", "/catalog-sync"].includes(req.path);
    if (isApiReq) {
      const status = Number(err.status || err.statusCode) || 500;
      return res.status(status).json({
        error: err.message || "Request processing failed.",
      });
    }
    return next(err);
  });

  // Multi-page crawlable application routing (Dev Vite Middleware vs Production Static Build)
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: "spa",
    });

    // When HMR is disabled in the runtime environment, provide a clean no-WebSocket
    // ESM shim for /@vite/client so CSS updates and import.meta.hot work without
    // opening failing HMR WebSockets.
    app.get("/@vite/client", (_req, res) => {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.send(`
const sheetsMap = new Map();
if (typeof document !== "undefined") {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
const cspNonce = typeof document !== "undefined" ? document.querySelector("meta[property=csp-nonce]")?.nonce : undefined;
let lastInsertedStyle;
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (cspNonce) {
      style.setAttribute("nonce", cspNonce);
    }
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== "." && url[0] !== "/")) return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export class ErrorOverlay {}
`);
    });

    // Route clean URLs to their respective crawlable HTML page entry points
    app.use((req, _res, next) => {
      const cleanPath = req.path.replace(/\/$/, "");
      if (cleanPath === "/login") {
        req.url = "/login/index.html";
      } else if (cleanPath === "/curriculum") {
        req.url = "/curriculum/index.html";
      } else if (cleanPath === "/results" || cleanPath === "/result") {
        req.url = "/results/index.html";
      } else if (cleanPath === "/guide") {
        req.url = "/guide/index.html";
      } else if (cleanPath === "/about") {
        req.url = "/about/index.html";
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get(["/login", "/login/"], (_req, res) => {
      res.sendFile(path.join(distPath, "login", "index.html"));
    });
    app.get(["/curriculum", "/curriculum/"], (_req, res) => {
      res.sendFile(path.join(distPath, "curriculum", "index.html"));
    });
    app.get(["/results", "/results/", "/result", "/result/"], (_req, res) => {
      res.sendFile(path.join(distPath, "results", "index.html"));
    });
    app.get(["/guide", "/guide/"], (_req, res) => {
      res.sendFile(path.join(distPath, "guide", "index.html"));
    });
    app.get(["/about", "/about/"], (_req, res) => {
      res.sendFile(path.join(distPath, "about", "index.html"));
    });
    app.get("*all", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
