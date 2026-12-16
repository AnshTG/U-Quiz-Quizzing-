import { QuizConfig, Question, QuestionDiscussionContext } from "../types";
import {
  sanitizeFullWebpageHtml,
  extractReadableTextFromHtml,
  markdownToStyledHtml,
  cleanVisiblePageText,
  stripMarkdownToPlainText,
} from "./webpageHtmlFormatter";

function extractCleanErrorText(rawInput: string, statusCode?: number): string {
  let text = String(rawInput || '').trim();
  let code = statusCode || 0;

  for (let depth = 0; depth < 3; depth++) {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) break;
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed?.error) {
        if (parsed.error.code && !code) code = Number(parsed.error.code);
        if (typeof parsed.error.message === 'string' && parsed.error.message.trim()) {
          text = parsed.error.message.trim();
          continue;
        }
      } else if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        if (parsed.code && !code) code = Number(parsed.code);
        text = parsed.message.trim();
        continue;
      }
    } catch {
      break;
    }
    break;
  }

  const lower = text.toLowerCase();
  if (
    code === 503 ||
    lower.includes('503') ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('spikes in demand')
  ) {
    return 'Error 503 (High Demand): Service is experiencing temporary high demand. Please retry in a few seconds.';
  }
  if (code === 429 || lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return 'Rate limit reached (Error 429). Please wait a moment and try again.';
  }
  return text;
}

async function fetchWithTransientRetry(
  endpoint: string,
  init: RequestInit,
  signal?: AbortSignal
): Promise<Response> {
  const res = await fetch(endpoint, { ...init, signal });
  if (![502, 503, 504].includes(res.status) || signal?.aborted) {
    return res;
  }
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, 1100);
    if (signal) {
      const onAbort = () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      };
      if (signal.aborted) {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      } else {
        signal.addEventListener('abort', onAbort, { once: true });
      }
    }
  });
  return fetch(endpoint, { ...init, signal });
}

class NonJsonResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NonJsonResponseError';
  }
}

/**
 * Safely parse a fetch Response as JSON, giving a clear error instead of
 * `Unexpected token '<', "<!doctype "... is not valid JSON` when HTML is returned.
 */
async function parseJsonSafe<T = any>(res: Response, endpointLabel: string): Promise<T> {
  const rawText = await res.text();
  const trimmed = rawText.trimStart();
  const contentType = (res.headers.get('content-type') || '').toLowerCase();

  if (
    !trimmed ||
    trimmed.startsWith('<') ||
    contentType.includes('text/html')
  ) {
    throw new NonJsonResponseError(
      `Endpoint ${endpointLabel} returned HTML instead of JSON (HTTP ${res.status}). Ensure the API server is running and try again.`
    );
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    throw new NonJsonResponseError(
      `Invalid JSON response received from ${endpointLabel} (HTTP ${res.status}). Please retry.`
    );
  }
}

/**
 * Extract human-readable error description from a fetch response (handles JSON or HTML error pages)
 */
async function parseResponseError(res: Response): Promise<string> {
  let message = `Server responded with HTTP ${res.status} (${res.statusText || 'Error'})`;
  if (res.status === 503) {
    message = 'Error 503 (High Demand): Service is experiencing temporary high demand. Please retry in a few seconds.';
  }
  try {
    const rawText = await res.text();
    if (!rawText) return message;

    try {
      const json = JSON.parse(rawText);
      if (json && json.error) {
        const errStr = typeof json.error === 'string' ? json.error : JSON.stringify(json.error);
        if (res.status === 413 || errStr.toLowerCase().includes('entity too large') || errStr.toLowerCase().includes('payload too large')) {
          return 'Request entity too large (HTTP 413). Upload has been automatically optimized to fit within gateway limits.';
        }
        return extractCleanErrorText(errStr, res.status);
      }
    } catch {
      // If it's an HTML error page (e.g. Vercel 504 / 502 / 500 / 413 error page)
      const cleanText = rawText
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<[^>]*>?/gm, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (cleanText) {
        if (cleanText.includes('404 NOT_FOUND') || cleanText.includes('This page doesn’t exist') || cleanText.includes('bom1::') || res.status === 404) {
          return 'Service endpoint route was temporarily unreachable (HTTP 404). Please retry in a moment.';
        }
        if (res.status === 413 || cleanText.includes('FUNCTION_PAYLOAD_TOO_LARGE') || cleanText.includes('Entity Too Large') || cleanText.includes('Payload Too Large') || cleanText.includes('413')) {
          return 'Uploaded content exceeded server gateway payload limits (HTTP 413: Entity Too Large). Files are now automatically optimized before transmission.';
        }
        if (cleanText.includes('FUNCTION_INVOCATION_TIMEOUT') || cleanText.includes('504') || cleanText.includes('Gateway Timeout')) {
          return 'Serverless generation timed out (504). Please try selecting fewer chapters or smaller question quantity.';
        }
        if (cleanText.includes('405') || cleanText.includes('Method Not Allowed')) {
          return 'API route returned 405 Method Not Allowed. Please ensure the serverless function is deployed.';
        }
        return extractCleanErrorText(`${message}: ${cleanText.slice(0, 180)}`, res.status);
      }
    }
  } catch {
    // ignore
  }
  return message;
}

export const generateQuestions = async (
  config: QuizConfig,
  signal?: AbortSignal
): Promise<Question[]> => {
  const endpoints = ['/api/generate-quiz', '/generate-quiz'];
  let lastError: Error | null = null;

  const sanitizedRetryItems =
    Array.isArray(config.retryIncorrectQuestions) && config.retryIncorrectQuestions.length > 0
      ? config.retryIncorrectQuestions.map((item) => ({
          question: (item.question || '').slice(0, 800),
          options: Array.isArray(item.options) ? item.options.slice(0, 6).map((o) => String(o).slice(0, 300)) : [],
          correctAnswer: (item.correctAnswer || '').slice(0, 400),
          userAnswer: (item.userAnswer || '').slice(0, 400),
          explanation: item.explanation ? item.explanation.slice(0, 350) : undefined,
        }))
      : undefined;

  const payloadConfig: QuizConfig = {
    ...config,
    includeWebImages: Boolean(config.includeWebImages),
    ...(sanitizedRetryItems ? { retryIncorrectQuestions: sanitizedRetryItems } : {}),
  };

  for (const endpoint of endpoints) {
    try {
      const res = await fetchWithTransientRetry(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({ config: payloadConfig }),
        },
        signal
      );

      if (!res.ok) {
        const errorDetail = await parseResponseError(res);
        // If 404 or 405 on first endpoint, try next
        if ((res.status === 404 || res.status === 405) && endpoint !== endpoints[endpoints.length - 1]) {
          console.warn(`Endpoint ${endpoint} returned ${res.status}, attempting fallback...`);
          continue;
        }
        throw new Error(errorDetail);
      }

      const data = await parseJsonSafe(res, endpoint);
      if (!data || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error('No questions could be generated. Please try again with different topics.');
      }

      return data.questions;
    } catch (err: any) {
      if (err.name === 'AbortError') {
        throw new Error('Assessment generation was cancelled.');
      }
      lastError = err;
      const shouldRetryNextEndpoint =
        err instanceof NonJsonResponseError ||
        err.message?.includes('404') ||
        err.message?.includes('405');
      if (!shouldRetryNextEndpoint) {
        break;
      }
    }
  }

  throw lastError || new Error('Failed to generate assessment questions. Please check your connection and configuration.');
};

export interface GeminiChatQueryOptions {
  messages: { role: 'user' | 'model'; content: string }[];
  classContext?: string;
  subjectContext?: string;
  syllabusYear?: string;
  questionContext?: QuestionDiscussionContext;
}

export interface GeminiChatResponse {
  reply: string;
  isTestable: boolean;
}

export const sendGeminiStudyQuery = async (
  options: GeminiChatQueryOptions,
  signal?: AbortSignal
): Promise<GeminiChatResponse> => {
  const endpoints = ['/api/chat', '/chat', '/api/gemini/chat', '/gemini/chat'];
  let primaryError: Error | null = null;
  let lastError: Error | null = null;

  for (const endpoint of endpoints) {
    try {
      const res = await fetchWithTransientRetry(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Cache-Control': 'no-store',
          },
          cache: 'no-store',
          body: JSON.stringify(options),
        },
        signal
      );

      if (!res.ok) {
        const errorDetail = await parseResponseError(res);
        if (!primaryError) {
          primaryError = new Error(errorDetail);
        }
        if ((res.status === 404 || res.status === 405) && endpoint !== endpoints[endpoints.length - 1]) {
          continue;
        }
        throw new Error(errorDetail);
      }

      const data = await parseJsonSafe(res, endpoint);
      if (!data || typeof data.reply !== 'string') {
        throw new Error('No response received from NCERT Study Mentor.');
      }

      const rawReply = data.reply || '';
      let isTestable = data.isTestable;

      // Extract and clean tag if present in reply text
      let cleanReply = rawReply;
      const testableMatch = rawReply.match(/<!--\s*TESTABLE:\s*(true|false)\s*-->/i);
      if (testableMatch) {
        isTestable = testableMatch[1].toLowerCase() === 'true';
        cleanReply = rawReply.replace(/<!--\s*TESTABLE:\s*(true|false)\s*-->/gi, '').trim();
      } else if (typeof isTestable !== 'boolean') {
        const isGreeting = /^(hi|hello|hey|welcome|namaste|good\s+(morning|afternoon|evening)|sure|you'?re\s+welcome|no\s+problem|thanks|thank\s+you)[\s!.]*$/i.test(cleanReply.trim());
        const isClarification = cleanReply.length < 200 && /\?[\s]*$/.test(cleanReply.trim()) && /(which|what|tell me|let me know)\s+(grade|class|subject|chapter|topic)/i.test(cleanReply);
        const hasAcademicSubjectContent = /(\b(formula|equation|theorem|definition|law|principle|property|reaction|force|energy|velocity|current|acid|base|cell|photosynthesis|fraction|geometry|trigonometry)\b|\\frac|\$|\bstep\s*1\b)/i.test(cleanReply);
        const hasStructure = (cleanReply.includes('\n- ') || cleanReply.includes('\n1. ')) && cleanReply.length > 140;

        isTestable = !isGreeting && !isClarification && (hasAcademicSubjectContent || hasStructure) && cleanReply.length >= 120;
      }

      return {
        reply: cleanReply,
        isTestable: Boolean(isTestable)
      };
    } catch (err: any) {
      if (err.name === 'AbortError') {
        throw new Error('Query was cancelled.');
      }
      if (!primaryError) {
        primaryError = err;
      }
      lastError = err;
      const shouldRetryNextEndpoint =
        err instanceof NonJsonResponseError ||
        err.message?.includes('404') ||
        err.message?.includes('405');
      if (!shouldRetryNextEndpoint) {
        break;
      }
    }
  }

  throw primaryError || lastError || new Error('Failed to communicate with NCERT Study Mentor.');
};

export interface ChatFollowUpItem {
  label: string;
  prompt: string;
}

/**
 * Generates contextual follow-up chips matching the current discussion using high-RPD model routing.
 */
export const fetchChatFollowUps = async (
  options: GeminiChatQueryOptions,
  signal?: AbortSignal
): Promise<ChatFollowUpItem[]> => {
  const endpoints = ['/api/chat', '/chat', '/api/gemini/chat', '/gemini/chat'];
  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Cache-Control': 'no-store',
        },
        cache: 'no-store',
        body: JSON.stringify({
          action: 'followups',
          ...options,
        }),
        signal,
      });
      if (!res.ok) {
        if ((res.status === 404 || res.status === 405) && endpoint !== endpoints[endpoints.length - 1]) {
          continue;
        }
        return [];
      }
      const data = await parseJsonSafe(res, endpoint);
      const list = Array.isArray(data?.followUps) ? data.followUps : [];
      return list
        .filter(
          (item: any) =>
            item &&
            typeof item.label === 'string' &&
            item.label.trim().length > 0 &&
            typeof item.prompt === 'string' &&
            item.prompt.trim().length > 0
        )
        .slice(0, 4);
    } catch (err: any) {
      if (err?.name === 'AbortError') return [];
    }
  }
  return [];
};

/**
 * Transcribe handwritten or computer-written notes image using OCR API
 */
export const transcribeNotesImage = async (
  imageBase64: string,
  mimeType: string = 'image/jpeg',
  signal?: AbortSignal
): Promise<{ transcribedText: string; wordCount: number }> => {
  const endpoints = ['/api/ocr', '/ocr'];
  let lastError: Error | null = null;

  for (const endpoint of endpoints) {
    try {
      const res = await fetchWithTransientRetry(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({ imageBase64, mimeType }),
        },
        signal
      );

      if (!res.ok) {
        const errorDetail = await parseResponseError(res);
        if ((res.status === 404 || res.status === 405) && endpoint !== endpoints[endpoints.length - 1]) {
          continue;
        }
        throw new Error(errorDetail);
      }

      const data = await parseJsonSafe(res, endpoint);
      return {
        transcribedText: data.transcribedText || '',
        wordCount: data.wordCount || 0,
      };
    } catch (err: any) {
      if (err.name === 'AbortError') {
        throw new Error('Transcription was cancelled.');
      }
      lastError = err;
      const shouldRetryNextEndpoint =
        err instanceof NonJsonResponseError ||
        err.message?.includes('404') ||
        err.message?.includes('405');
      if (!shouldRetryNextEndpoint) {
        break;
      }
    }
  }

  throw lastError || new Error('Failed to transcribe notes image. Please try again.');
};

/**
 * Parse Wikipedia language code and page title from Wikipedia desktop, mobile, or index URLs
 */
/**
 * Parse Wikipedia language code and page title from Wikipedia desktop, mobile, or index URLs
 */
export function parseWikipediaUrl(rawUrl: string): { lang: string; title: string; domain: string } | null {
  try {
    let clean = rawUrl.trim().replace(/^["'<(\[]+|[>"')\]]+$/g, '').trim();
    const urlStr = clean.startsWith('http') ? clean : `https://${clean}`;
    const parsed = new URL(urlStr);
    const hostMatch = parsed.hostname.match(/^(?:([a-z0-9-]+)(?:\.m)?)?\.(wikipedia|wikibooks|wikiversity|wikimedia)\.org$/i);
    let lang = 'en';
    let domain = 'wikipedia.org';

    if (hostMatch) {
      lang = hostMatch[1] ? hostMatch[1].toLowerCase() : 'en';
      domain = `${hostMatch[2].toLowerCase()}.org`;
    } else if (/wikipedia\.org$/i.test(parsed.hostname)) {
      lang = 'en';
      domain = 'wikipedia.org';
    } else {
      return null;
    }

    let title = '';
    if (parsed.pathname.startsWith('/wiki/')) {
      const rawTitle = parsed.pathname.replace(/^\/wiki\//, '');
      title = decodeURIComponent(rawTitle.split('#')[0].split('?')[0]);
    } else if (parsed.searchParams.has('title')) {
      title = decodeURIComponent(parsed.searchParams.get('title') || '');
    }

    if (!title) return null;
    return { lang, title: title.replace(/_/g, ' ').trim(), domain };
  } catch {
    return null;
  }
}

export interface WebpageFetchResult {
  title: string;
  text: string;
  html?: string;
  wordCount: number;
  url: string;
  siteName?: string;
  description?: string;
  fetchMethod?: 'wikipedia' | 'gdoc' | 'direct' | 'reader' | 'search';
}

/**
 * Direct client-side Wikipedia extraction with CORS (origin=*)
 * Fetches BOTH clean text (for question formulation) and full REST article HTML (for visual webpage viewing).
 */
export const fetchWikipediaDirect = async (
  rawUrl: string,
  signal?: AbortSignal
): Promise<WebpageFetchResult> => {
  const parsed = parseWikipediaUrl(rawUrl);
  if (!parsed) {
    throw new Error('Not a recognized Wikipedia article URL format.');
  }

  const { lang, title, domain } = parsed;
  const wikiBaseUrl = `https://${lang}.${domain}/wiki/`;

  // Step 1: Fetch plain-text extract AND complete REST v1 article HTML in parallel
  try {
    const apiUrl = `https://${lang}.${domain}/w/api.php?action=query&format=json&prop=extracts&explaintext=1&titles=${encodeURIComponent(title)}&redirects=1&origin=*`;
    const restHtmlUrl = `https://${lang}.${domain}/api/rest_v1/page/html/${encodeURIComponent(title)}`;

    const [textSettled, htmlSettled] = await Promise.allSettled([
      fetch(apiUrl, { method: 'GET', headers: { Accept: 'application/json' }, signal }),
      fetch(restHtmlUrl, { method: 'GET', headers: { Accept: 'text/html' }, signal }),
    ]);

    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    let resolvedTitle = title;
    let resolvedText = '';
    let resolvedHtml = '';

    if (textSettled.status === 'fulfilled' && textSettled.value.ok) {
      const data = await textSettled.value.json();
      const pages = data.query?.pages || {};
      const pageId = Object.keys(pages)[0];
      const page = pages[pageId];
      if (page && pageId !== '-1' && page.extract && page.extract.trim().length >= 40) {
        resolvedTitle = page.title || title;
        resolvedText = page.extract
          .replace(/={2,4}\s*(References|External links|See also|Notes|Further reading|Bibliography)\s*={2,4}[\s\S]*/i, '')
          .trim();
        if (/often refers to:|may also refer to:|may refer to:/i.test(resolvedText)) {
          resolvedText += '\n\n[Encyclopedia Scope: Multi-disciplinary overview. Assessment questions will synthesize facts across the referenced terms.]';
        }
      }
    }

    if (htmlSettled.status === 'fulfilled' && htmlSettled.value.ok) {
      const rawHtml = await htmlSettled.value.text();
      if (rawHtml && rawHtml.length > 200) {
        const extracted = extractReadableTextFromHtml(rawHtml, title);
        if (!resolvedTitle || resolvedTitle === title) {
          resolvedTitle = extracted.title.replace(/\s*-\s*Wikipedia$/i, '').trim() || title;
        }
        if (!resolvedText && extracted.text.length >= 40) {
          resolvedText = extracted.text;
        }
        resolvedHtml = sanitizeFullWebpageHtml(rawHtml, wikiBaseUrl, {
          title: resolvedTitle,
          isWikipedia: true,
        });
      }
    }

    const cleanedPlainText = cleanVisiblePageText(resolvedText);
    const words = cleanedPlainText.split(/\s+/).filter(Boolean).length;
    if (words >= 15) {
      const canonicalUrl = `https://${lang}.${domain}/wiki/${encodeURIComponent(resolvedTitle.replace(/ /g, '_'))}`;
      return {
        title: resolvedTitle,
        text: cleanedPlainText.slice(0, 50000),
        html:
          resolvedHtml ||
          markdownToStyledHtml(resolvedText, {
            title: resolvedTitle,
            url: canonicalUrl,
            subtitle: `${lang.toUpperCase()} Wikipedia Article`,
          }),
        wordCount: words,
        url: canonicalUrl,
        siteName: 'Wikipedia',
        fetchMethod: 'wikipedia',
      };
    }
  } catch (err: any) {
    if (err.name === 'AbortError') throw err;
  }

  // Step 2: Wikipedia Search Generator fallback (resolves titles with slight spelling variations)
  try {
    const searchUrl = `https://${lang}.${domain}/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(title)}&gsrlimit=1&prop=extracts&explaintext=1&format=json&origin=*`;
    const res = await fetch(searchUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });

    if (res.ok) {
      const data = await res.json();
      const pages = data.query?.pages || {};
      const pageId = Object.keys(pages)[0];
      const page = pages[pageId];

      if (page && page.extract && page.extract.trim().length >= 40) {
        const resolvedTitle = page.title || title;
        const cleanExtract = page.extract
          .replace(/={2,4}\s*(References|External links|See also|Notes|Further reading|Bibliography)\s*={2,4}[\s\S]*/i, '')
          .trim();

        let resolvedHtml = '';
        try {
          const restRes = await fetch(
            `https://${lang}.${domain}/api/rest_v1/page/html/${encodeURIComponent(resolvedTitle)}`,
            { method: 'GET', headers: { Accept: 'text/html' }, signal }
          );
          if (restRes.ok) {
            const rawHtml = await restRes.text();
            if (rawHtml && rawHtml.length > 200) {
              resolvedHtml = sanitizeFullWebpageHtml(rawHtml, wikiBaseUrl, {
                title: resolvedTitle,
                isWikipedia: true,
              });
            }
          }
        } catch {
          // fallback below
        }

        const canonicalUrl = `https://${lang}.${domain}/wiki/${encodeURIComponent(resolvedTitle.replace(/ /g, '_'))}`;
        const cleanedPlainExtract = cleanVisiblePageText(cleanExtract);
        const words = cleanedPlainExtract.split(/\s+/).filter(Boolean).length;
        return {
          title: resolvedTitle,
          text: cleanedPlainExtract.slice(0, 50000),
          html:
            resolvedHtml ||
            markdownToStyledHtml(cleanExtract, {
              title: resolvedTitle,
              url: canonicalUrl,
              subtitle: `${lang.toUpperCase()} Wikipedia Article`,
            }),
          wordCount: words,
          url: canonicalUrl,
          siteName: 'Wikipedia',
          fetchMethod: 'wikipedia',
        };
      }
    }
  } catch (err: any) {
    if (err.name === 'AbortError') throw err;
  }

  // Step 3: Wikipedia REST v1 page summary fallback
  try {
    const restUrl = `https://${lang}.${domain}/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
    const res = await fetch(restUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.extract && data.extract.trim().length >= 40) {
        const fullContent = `${data.title}\n\n${data.description ? `Overview: ${data.description}\n\n` : ''}${data.extract}`;
        const pageUrl = data.content_urls?.desktop?.page || `https://${lang}.${domain}/wiki/${encodeURIComponent(title)}`;
        return {
          title: data.title || title,
          text: fullContent,
          html: markdownToStyledHtml(fullContent, { title: data.title || title, url: pageUrl }),
          wordCount: fullContent.split(/\s+/).filter(Boolean).length,
          url: pageUrl,
          siteName: 'Wikipedia',
          fetchMethod: 'wikipedia',
        };
      }
    }
  } catch (err: any) {
    if (err.name === 'AbortError') throw err;
  }

  throw new Error(`The article "${title}" could not be located on Wikipedia. Please verify the topic title.`);
};

/**
 * Fetch and scrape both complete HTML webpage view and clean extracted study text from a URL.
 */
export const fetchWebpageContent = async (
  url: string,
  signal?: AbortSignal
): Promise<WebpageFetchResult> => {
  let cleanUrl = url.trim().replace(/^["'<(\[]+|[>"')\]]+$/g, '').trim();
  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    cleanUrl = `https://${cleanUrl}`;
  }

  // If the target is a Wikipedia/Wikimedia URL, prioritize direct browser extraction (includes full REST HTML)
  if (/wiki(pedia|books|versity|media)\.org/i.test(cleanUrl)) {
    try {
      return await fetchWikipediaDirect(cleanUrl, signal);
    } catch (wikiErr: any) {
      if (wikiErr.name === 'AbortError') throw wikiErr;
      console.warn('Direct Wikipedia fetch encountered issue, attempting backend endpoint fallback:', wikiErr);
    }
  }

  const endpoints = ['/api/fetch-url', '/fetch-url'];
  let lastError: Error | null = null;

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ url: cleanUrl }),
        signal,
      });

      if (!res.ok) {
        const errorDetail = await parseResponseError(res);
        if ((res.status === 404 || res.status === 405) && endpoint !== endpoints[endpoints.length - 1]) {
          continue;
        }
        throw new Error(errorDetail);
      }

      const data = await parseJsonSafe(res, endpoint);
      if (data && data.text && data.text.trim().length >= 30) {
        const title = data.title || cleanUrl;
        const resolvedUrl = data.url || cleanUrl;
        return {
          title,
          text: data.text || '',
          html:
            data.html ||
            markdownToStyledHtml(data.text || '', {
              title,
              url: resolvedUrl,
              subtitle: data.siteName || undefined,
            }),
          wordCount: data.wordCount || data.text.split(/\s+/).filter(Boolean).length,
          url: resolvedUrl,
          siteName: data.siteName,
          description: data.description,
          fetchMethod: data.fetchMethod,
        };
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        throw new Error('Webpage extraction was cancelled.');
      }
      lastError = err;
      const shouldRetryNextEndpoint =
        err instanceof NonJsonResponseError ||
        err.message?.includes('404') ||
        err.message?.includes('405');
      if (!shouldRetryNextEndpoint) {
        break;
      }
    }
  }

  // High-resilience client-side reader mode fallback (renders JS SPAs into full HTML + text)
  try {
    const readerRes = await fetch(`https://r.jina.ai/${cleanUrl}`, {
      headers: { Accept: 'text/plain' },
      signal,
    });
    if (readerRes.ok) {
      const markdown = await readerRes.text();
      if (markdown && markdown.length > 80 && !markdown.includes('Target URL returned error 404')) {
        const titleMatch = markdown.match(/^Title:\s*(.+)$/im) || markdown.match(/^#+\s+(.+)$/m);
        let hostname = cleanUrl;
        try {
          hostname = new URL(cleanUrl).hostname;
        } catch {
          // ignore
        }
        const title = titleMatch ? titleMatch[1].trim() : hostname;
        const cleanContent = stripMarkdownToPlainText(markdown);
        const words = cleanContent.split(/\s+/).filter(Boolean).length;
        if (words >= 20) {
          return {
            title,
            text: cleanContent.slice(0, 48000),
            html: markdownToStyledHtml(markdown, {
              title,
              url: cleanUrl,
              subtitle: `Rendered Page View · ${hostname}`,
            }),
            wordCount: words,
            url: cleanUrl,
            siteName: hostname,
            fetchMethod: 'reader',
          };
        }
      }
    }
  } catch (readerErr: any) {
    if (readerErr.name === 'AbortError') throw readerErr;
  }

  throw lastError || new Error('Failed to fetch webpage content. Please check the URL or paste notes manually.');
};

/**
 * Builds a same-origin image proxy URL to bypass external hotlink/Referer errors.
 */
export function buildProxyImageUrl(rawUrl: string): string | null {
  if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.includes('/api/diagram-image?proxyUrl=')) {
    return null;
  }
  if (!/^https?:\/\//i.test(rawUrl)) return null;
  return `/api/diagram-image?proxyUrl=${encodeURIComponent(rawUrl)}`;
}


