import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  getOrderedCandidateModels,
  isTransientDemandError,
  markModelRateLimited,
} from './_geminiModels.js';

export interface VerifiedInternetImage {
  imageUrl: string;
  proxyUrl: string;
  title: string;
  caption: string;
  pageUrl?: string;
  sourceDomain: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  base64: string;
}

const STOP_WORDS = new Set([
  'chapter', 'unit', 'part', 'class', 'ncert', 'cbse', 'selected', 'topics',
  'introduction', 'basic', 'basics', 'notes', 'study', 'material', 'and',
  'the', 'for', 'with', 'from', 'into', 'about', 'overview', 'summary',
]);

const JUNK_IMAGE_PATTERNS = [
  /logo/i, /icon/i, /favicon/i, /badge/i, /banner/i, /flag_of/i,
  /coat_of_arms/i, /emblem/i, /signature/i, /commons-logo/i, /wikibooks/i,
  /wikimedia-logo|wikimedia_logo/i, /question_book/i, /ambox/i, /padlock/i, /disambig/i,
  /stub/i, /portal-icon/i, /sound-icon/i, /speaker/i, /edit-icon/i,
  /portrait/i, /headshot/i, /statue/i, /bust_of/i,
  /in_farsi|without_labels|unlabeled|[_-](?:fa|ar|ru|zh|ja|ko|hi|ta|te|ml|mr|gu|bn|de|fr|es|pt|pl|tr|uk|vi|kr)\.(?:svg|png|jpe?g)/i,
];

function buildSearchQueriesFromConfig(config: {
  subject?: string;
  class?: string;
  topics?: string[];
  sourceTitle?: string;
  sourceContent?: string;
}): string[] {
  const queries: string[] = [];
  const subjectClean = (config.subject || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\bcustom assessment\b/gi, '')
    .trim();

  const rawTopics = Array.isArray(config.topics) ? config.topics : [];
  for (const rawTopic of rawTopics.slice(0, 3)) {
    const cleaned = rawTopic
      .replace(/^\[[^\]]+\]\s*/g, '')
      .replace(/^(?:ch\.?|chapter|unit)\s*\d+\s*[:.-]\s*/i, '')
      .replace(/^\d+\s*[:.-]\s*/i, '')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[^\w\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length >= 3) {
      const words = cleaned
        .split(' ')
        .filter((w) => w.length > 2 && !STOP_WORDS.has(w.toLowerCase()));
      const concise = words.slice(0, 2).join(' ').trim();
      const broader = words.slice(0, 4).join(' ').trim();
      if (concise.length >= 3) {
        queries.push(concise);
      }
      if (broader.length >= 3 && broader.toLowerCase() !== concise.toLowerCase()) {
        queries.push(
          subjectClean && !broader.toLowerCase().includes(subjectClean.toLowerCase()) && words.length <= 2
            ? `${broader} ${subjectClean}`
            : broader
        );
      }
    }
  }

  if (queries.length === 0 && config.sourceTitle) {
    const cleanTitle = config.sourceTitle
      .replace(/\.(pdf|png|jpg|jpeg|txt)$/i, '')
      .replace(/[^\w\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleanTitle.length >= 3) {
      queries.push(cleanTitle);
    }
  }

  if (queries.length === 0 && config.sourceContent) {
    const words = config.sourceContent
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 4 && !STOP_WORDS.has(w.toLowerCase()))
      .slice(0, 5);
    if (words.length >= 2) {
      queries.push(words.join(' '));
    }
  }

  return Array.from(new Set(queries)).slice(0, 3);
}

function isCleanEducationalFilename(title: string, rawUrl: string): boolean {
  let pathname = rawUrl || '';
  try {
    pathname = new URL(rawUrl).pathname;
  } catch {
    // keep raw string
  }
  const checkTarget = `${title || ''} ${pathname}`.trim();
  if (!checkTarget) return false;
  return !JUNK_IMAGE_PATTERNS.some((rx) => rx.test(checkTarget));
}

function sanitizeHtmlCaption(raw: string): string {
  return (raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260);
}

interface CandidateWebImageMeta {
  imageUrl: string;
  title: string;
  caption: string;
  pageUrl?: string;
  sourceDomain: string;
}

async function searchWikipediaAndCommonsCandidates(
  query: string
): Promise<CandidateWebImageMeta[]> {
  const candidates: CandidateWebImageMeta[] = [];
  const seenUrls = new Set<string>();
  const headers = {
    'User-Agent': 'UQuizEducationalBot/1.0 (+https://uquizzes.vercel.app)',
    Accept: 'application/json',
  };

  const pushCandidate = (item: CandidateWebImageMeta) => {
    if (!item.imageUrl || seenUrls.has(item.imageUrl)) return;
    if (!isCleanEducationalFilename(item.title, item.imageUrl)) return;
    seenUrls.add(item.imageUrl);
    candidates.push(item);
  };

  // 1. Wikimedia Commons Educational Diagrams & Illustrations FIRST (iiurlwidth=900 rasterizes educational SVGs to PNG!)
  const commonsQueries = [`${query} diagram`, query];
  for (const cq of commonsQueries) {
    if (candidates.length >= 4) break;
    try {
      const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
        cq
      )}&gsrlimit=6&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=900&format=json&origin=*`;
      const res = await fetch(commonsUrl, { headers, signal: AbortSignal.timeout(4000) });
      if (res.ok) {
        const json: any = await res.json();
        const pages = Object.values(json?.query?.pages || {}) as any[];
        pages.sort((a, b) => (a.index || 99) - (b.index || 99));
        for (const p of pages) {
          const info = Array.isArray(p?.imageinfo) ? p.imageinfo[0] : null;
          if (!info) continue;
        const rawThumb = info.thumburl || info.url;
        const mime = String(info.thumbmime || info.mime || '').toLowerCase();
        const width = Number(info.thumbwidth || info.width || 0);
        const height = Number(info.thumbheight || info.height || 0);

        if (
          typeof rawThumb === 'string' &&
          /^https:\/\//i.test(rawThumb) &&
          !/\.svg(\?|$)/i.test(rawThumb) &&
          (!mime || /image\/(png|jpeg|jpg|webp)/.test(mime)) &&
          (width === 0 || width >= 300) &&
          (height === 0 || height >= 180)
        ) {
          const cleanName = String(p.title || '')
            .replace(/^File:/i, '')
            .replace(/\.[a-z0-9]+$/i, '')
            .replace(/[_-]+/g, ' ')
            .trim();
          const desc = sanitizeHtmlCaption(
            info?.extmetadata?.ImageDescription?.value ||
              info?.extmetadata?.ObjectName?.value ||
              ''
          );
            pushCandidate({
              imageUrl: rawThumb,
              title: cleanName || query,
              caption: desc || `Wikimedia Commons reference for ${cleanName || query}`,
              pageUrl: info.descriptionurl,
              sourceDomain: 'commons.wikimedia.org',
            });
          }
        }
      }
    } catch {
      // Ignore transient Wikimedia Commons failure
    }
  }

  // 2. English Wikipedia Page Search + PageImages (topic-relevant educational photos/diagrams)
  try {
    const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      query
    )}&gsrlimit=4&prop=pageimages|info&piprop=thumbnail|name&pithumbsize=900&inprop=url&format=json&origin=*`;
    const res = await fetch(wikiUrl, { headers, signal: AbortSignal.timeout(4500) });
    if (res.ok) {
      const json: any = await res.json();
      const pages = Object.values(json?.query?.pages || {}) as any[];
      pages.sort((a, b) => (a.index || 99) - (b.index || 99));
      for (const p of pages) {
        const thumb = p?.thumbnail?.source;
        const w = Number(p?.thumbnail?.width || 0);
        const h = Number(p?.thumbnail?.height || 0);
        if (
          typeof thumb === 'string' &&
          /^https:\/\//i.test(thumb) &&
          !/\.svg$/i.test(thumb) &&
          (w === 0 || w >= 280) &&
          (h === 0 || h >= 180)
        ) {
          pushCandidate({
            imageUrl: thumb,
            title: p.title || query,
            caption: `Wikipedia reference image for ${p.title || query}`,
            pageUrl: p.fullurl,
            sourceDomain: 'en.wikipedia.org',
          });
        }
      }
    }
  } catch {
    // Ignore transient Wikipedia failure
  }

  return candidates;
}

async function searchInternetImageViaGrounding(
  ai: GoogleGenAI,
  query: string
): Promise<CandidateWebImageMeta[]> {
  const candidates: CandidateWebImageMeta[] = [];
  try {
    const models = getOrderedCandidateModels(['gemini-3.5-flash-lite', 'gemini-4-hydrogen']);
    const prompt = `Search the internet for 2 high-resolution educational Wikimedia Commons File pages or Wikipedia articles with clear labeled images/diagrams for: "${query}".
Return JSON only: {"wikipediaPages": ["https://en.wikipedia.org/wiki/..."], "wikimediaFiles": ["File:..."]}`;

    for (const model of models) {
      try {
        const res = await Promise.race([
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              tools: [{ googleSearch: {} }],
              ...(model === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          }),
          new Promise<null>((_, reject) => setTimeout(() => reject(new Error('Grounding timeout')), 6500)),
        ]);

        const text = res?.text || '';
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        const fileTitles: string[] = [];
        const wikiSlugs: string[] = [];

        if (jsonMatch) {
          try {
            const parsed = JSON.parse(jsonMatch[0]);
            if (Array.isArray(parsed.wikimediaFiles)) {
              for (const f of parsed.wikimediaFiles) {
                if (typeof f === 'string' && f.trim()) {
                  fileTitles.push(f.startsWith('File:') ? f.trim() : `File:${f.trim()}`);
                }
              }
            }
            if (Array.isArray(parsed.wikipediaPages)) {
              for (const u of parsed.wikipediaPages) {
                const m = String(u || '').match(/en\.wikipedia\.org\/wiki\/([^#?]+)/i);
                if (m) wikiSlugs.push(decodeURIComponent(m[1]));
              }
            }
          } catch {
            // ignore JSON parse issues
          }
        }

        const groundingChunks = res?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        for (const chunk of groundingChunks) {
          const uri = String(chunk?.web?.uri || '');
          const fMatch = uri.match(/commons\.wikimedia\.org\/wiki\/(File:[^#?]+)/i);
          if (fMatch) fileTitles.push(decodeURIComponent(fMatch[1]));
          const wMatch = uri.match(/en\.wikipedia\.org\/wiki\/([^#?]+)/i);
          if (wMatch) wikiSlugs.push(decodeURIComponent(wMatch[1]));
        }

        if (fileTitles.length > 0) {
          const resolveUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
            fileTitles.slice(0, 3).join('|')
          )}&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=900&format=json&origin=*`;
          const r = await fetch(resolveUrl, {
            headers: { 'User-Agent': 'UQuizEducationalBot/1.0' },
            signal: AbortSignal.timeout(4000),
          });
          if (r.ok) {
            const j: any = await r.json();
            for (const p of Object.values(j?.query?.pages || {}) as any[]) {
              const info = p?.imageinfo?.[0];
              const thumb = info?.thumburl || info?.url;
              if (
                typeof thumb === 'string' &&
                /^https:\/\//i.test(thumb) &&
                !/\.svg(\?|$)/i.test(thumb) &&
                isCleanEducationalFilename(String(p.title || ''), thumb)
              ) {
                candidates.push({
                  imageUrl: thumb,
                  title: String(p.title || query).replace(/^File:/i, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' '),
                  caption: sanitizeHtmlCaption(info?.extmetadata?.ImageDescription?.value || query),
                  pageUrl: info?.descriptionurl,
                  sourceDomain: 'commons.wikimedia.org',
                });
              }
            }
          }
        }

        if (wikiSlugs.length > 0 && candidates.length === 0) {
          const resolveUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
            wikiSlugs.slice(0, 3).join('|')
          )}&prop=pageimages|info&piprop=thumbnail&pithumbsize=900&inprop=url&format=json&origin=*`;
          const r = await fetch(resolveUrl, {
            headers: { 'User-Agent': 'UQuizEducationalBot/1.0' },
            signal: AbortSignal.timeout(4000),
          });
          if (r.ok) {
            const j: any = await r.json();
            for (const p of Object.values(j?.query?.pages || {}) as any[]) {
              const thumb = p?.thumbnail?.source;
              if (
                typeof thumb === 'string' &&
                /^https:\/\//i.test(thumb) &&
                !/\.svg(\?|$)/i.test(thumb) &&
                isCleanEducationalFilename(String(p.title || ''), thumb)
              ) {
                candidates.push({
                  imageUrl: thumb,
                  title: p.title || query,
                  caption: `Wikipedia reference image for ${p.title || query}`,
                  pageUrl: p.fullurl,
                  sourceDomain: 'en.wikipedia.org',
                });
              }
            }
          }
        }

        if (candidates.length > 0) break;
      } catch (err) {
        markModelRateLimited(model, err);
      }
    }
  } catch {
    // ignore grounding fallback failure
  }
  return candidates;
}

async function downloadAndVerifyImage(
  meta: CandidateWebImageMeta
): Promise<VerifiedInternetImage | null> {
  try {
    const res = await fetch(meta.imageUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; UQuizEducationalBot/1.0; +https://uquizzes.vercel.app)',
        Accept: 'image/png,image/jpeg,image/webp,*/*',
      },
      signal: AbortSignal.timeout(6500),
    });
    if (!res.ok) return null;

    const rawMime = (res.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
    let mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | null = null;
    if (rawMime === 'image/png') mimeType = 'image/png';
    else if (rawMime === 'image/jpeg' || rawMime === 'image/jpg') mimeType = 'image/jpeg';
    else if (rawMime === 'image/webp') mimeType = 'image/webp';
    else if (/\.png(\?|$)/i.test(meta.imageUrl)) mimeType = 'image/png';
    else if (/\.(jpe?g)(\?|$)/i.test(meta.imageUrl)) mimeType = 'image/jpeg';
    if (!mimeType) return null;

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 6000 || buf.length > 2600000) return null;

    return {
      imageUrl: meta.imageUrl,
      proxyUrl: `/api/diagram-image?proxyUrl=${encodeURIComponent(meta.imageUrl)}`,
      title: meta.title,
      caption: meta.caption,
      pageUrl: meta.pageUrl,
      sourceDomain: meta.sourceDomain,
      mimeType,
      base64: buf.toString('base64'),
    };
  } catch {
    return null;
  }
}

async function expandTopicToVisualSearchTerms(
  ai: GoogleGenAI,
  config: {
    class?: string;
    subject?: string;
    topics?: string[];
    sourceTitle?: string;
    sourceContent?: string;
  },
  fallbackQueries: string[]
): Promise<string[]> {
  try {
    const topicText = Array.isArray(config.topics) && config.topics.length > 0
      ? config.topics.slice(0, 3).join(', ')
      : (config.sourceTitle || fallbackQueries.join(', '));
    if (!topicText) return fallbackQueries;

    const models = getOrderedCandidateModels(['gemini-3.5-flash-lite']);
    const model = models[0] || 'gemini-3.5-flash-lite';
    const res: any = await Promise.race([
      ai.models.generateContent({
        model,
        contents: `Given this school study topic (${config.class || 'School'} ${config.subject || ''}: "${topicText}"), output 3 short, specific English Wikimedia Commons / Wikipedia image search phrases (2 to 4 words each) for clear educational diagrams, ray schemes, apparatus figures, or anatomical charts directly from this topic. Do NOT include the word "diagram" or punctuation.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
      }),
      new Promise<null>((_, reject) => setTimeout(() => reject(new Error('Query expand timeout')), 3500)),
    ]);

    const parsed = JSON.parse((res?.text || '[]').trim());
    if (Array.isArray(parsed) && parsed.length > 0) {
      const cleaned = parsed
        .map((s: any) => String(s || '').replace(/\bdiagram\b/gi, '').replace(/\s+/g, ' ').trim())
        .filter((s: string) => s.length >= 3);
      if (cleaned.length > 0) {
        return Array.from(new Set([...cleaned.slice(0, 3), ...fallbackQueries])).slice(0, 4);
      }
    }
  } catch {
    // Fall back silently to deterministic queries
  }
  return fallbackQueries;
}

/**
 * Step 1 + Step 2:
 * Looks on the internet FIRST for real verified images matching the quiz topics,
 * downloads the verified raster image, sends that actual image into multimodal Gemini,
 * and creates assessment questions grounded completely in what is visible inside THAT image.
 * Uses zero AI image generation and zero paid API keys.
 */
export async function generateInternetImageQuestionsFirst(
  ai: GoogleGenAI,
  config: {
    class?: string;
    subject?: string;
    topics?: string[];
    strength?: string;
    questionType?: string;
    sourceTitle?: string;
    sourceContent?: string;
    syllabusYear?: string;
  },
  targetImageQuestionCount: number
): Promise<any[]> {
  if (targetImageQuestionCount <= 0) return [];

  const heuristicQueries = buildSearchQueriesFromConfig(config);
  const queries = await expandTopicToVisualSearchTerms(ai, config, heuristicQueries);
  if (queries.length === 0) return [];

  // Step 1: Gather verified internet image candidates
  const candidatePool: CandidateWebImageMeta[] = [];
  const seenUrls = new Set<string>();

  for (const q of queries) {
    const found = await searchWikipediaAndCommonsCandidates(q);
    for (const item of found) {
      if (!seenUrls.has(item.imageUrl)) {
        seenUrls.add(item.imageUrl);
        candidatePool.push(item);
      }
    }
    if (candidatePool.length >= targetImageQuestionCount * 4) break;
  }

  // Fallback to Google Search grounding if direct Wikipedia/Commons search returned nothing
  if (candidatePool.length === 0 && queries[0]) {
    const grounded = await searchInternetImageViaGrounding(ai, queries[0]);
    for (const item of grounded) {
      if (!seenUrls.has(item.imageUrl)) {
        seenUrls.add(item.imageUrl);
        candidatePool.push(item);
      }
    }
  }

  if (candidatePool.length === 0) return [];

  // Download & verify a small pool of real images so unsuitable ones can be skipped cleanly
  const maxVerifiedPool = Math.min(3, Math.max(2, targetImageQuestionCount * 2));
  const verifiedImages: VerifiedInternetImage[] = [];
  for (const candidate of candidatePool.slice(0, 6)) {
    const verified = await downloadAndVerifyImage(candidate);
    if (verified) {
      verifiedImages.push(verified);
      if (verifiedImages.length >= maxVerifiedPool) break;
    }
  }

  if (verifiedImages.length === 0) return [];

  // Step 2: Pass each real verified image into multimodal Gemini to author 1 question strictly from THAT image
  const strength = config.strength || 'Medium';
  const questionType = config.questionType || 'single';
  const isMultipleOnly = questionType === 'multiple';
  const isMixed = questionType === 'both';

  const formatInstruction = isMultipleOnly
    ? `Multiple choice (MORE THAN ONE correct answer: 2 or 3 correct options joined by " | " in "correctAnswer", set "isMultiple": true, include "(Select all that apply)" in question).`
    : isMixed
      ? `Either single choice ("isMultiple": false, 1 exact option in "correctAnswer") or multiple choice ("isMultiple": true, 2-3 options joined by " | ").`
      : `Single choice ONLY ("isMultiple": false, exactly 1 matching option string in "correctAnswer").`;

  const createdQuestions: any[] = [];
  const candidateModels = getOrderedCandidateModels(['gemini-3.5-flash-lite', 'gemini-4-hydrogen']);

  for (const img of verifiedImages) {
    if (createdQuestions.length >= targetImageQuestionCount) break;
    const topicLabel = (Array.isArray(config.topics) && config.topics.length > 0 ? config.topics.join(', ') : queries.join(', '));
    const prompt = `You are creating an NCERT-aligned academic question (${config.class || 'General'}, Subject: ${config.subject || 'General'}, Topic: ${topicLabel}, Difficulty: ${strength}) based COMPLETELY on the attached real image retrieved from the internet.

IMAGE SOURCE METADATA:
- Title: ${img.title}
- Source Domain: ${img.sourceDomain}
- Reference Note: ${img.caption}

STRICT VISUAL GROUNDING MANDATE:
1. First verify whether THIS attached image is genuinely useful for teaching "${topicLabel}" in ${config.class || 'school'} ${config.subject || ''}. If it is blurry, blank, non-English/unreadable, an unrelated organism/building/portrait, or off-topic for "${topicLabel}", set "isImageUsable": false.
2. Inspect EVERY visible label, arrow, region, ray, formula, number, or visual feature actually inside THIS attached image.
3. Create EXACTLY ONE question that is 100% based on what is directly shown in THIS attached image.
4. Explicitly frame the question around the image (e.g., "Based on the shown image...", "In the given figure of ...").
5. NEVER invent or refer to labels like "Part X" or "Structure A" unless the letter "X" or "A" is actually visibly drawn inside the attached image!
6. Format rule: ${formatInstruction}
7. Wrap ALL math/chemistry symbols cleanly in $...$ LaTeX / \\ce{...}. Do not use markdown code fences.`;

    let generatedItem: any = null;

    for (const modelName of candidateModels) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const timeoutMs = modelName === 'gemini-4-hydrogen' ? 18000 : 14000;
          const res: any = await Promise.race([
            ai.models.generateContent({
              model: modelName,
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      inlineData: {
                        mimeType: img.mimeType,
                        data: img.base64,
                      },
                    },
                    { text: prompt },
                  ],
                },
              ],
              config: {
                ...(modelName === 'gemini-4-hydrogen'
                  ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                  : {}),
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    isImageUsable: { type: Type.BOOLEAN },
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctAnswer: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    isMultiple: { type: Type.BOOLEAN },
                    imageCaption: { type: Type.STRING },
                  },
                  required: ['isImageUsable', 'question', 'options', 'correctAnswer', 'explanation'],
                },
              },
            }),
            new Promise<null>((_, reject) =>
              setTimeout(() => reject(new Error(`Timeout on ${modelName}`)), timeoutMs)
            ),
          ]);

          const rawText = (res?.text || '').trim();
          if (!rawText) throw new Error('Empty multimodal response');
          const parsed = JSON.parse(rawText);
          if (
            parsed?.isImageUsable !== false &&
            typeof parsed?.question === 'string' &&
            parsed.question.trim().length > 10 &&
            Array.isArray(parsed.options) &&
            parsed.options.length === 4 &&
            parsed.correctAnswer
          ) {
            generatedItem = {
              question: parsed.question.trim(),
              options: parsed.options.slice(0, 4).map((o: any) => String(o).trim()),
              correctAnswer: String(parsed.correctAnswer).trim(),
              explanation: String(parsed.explanation || '').trim(),
              isMultiple: Boolean(parsed.isMultiple),
              diagram: {
                title: img.title,
                caption: (parsed.imageCaption || img.caption || '').trim(),
                source: 'web_image' as const,
                imageUrl: img.proxyUrl,
                fallbackImageUrl: img.imageUrl,
                wikipediaPage: img.pageUrl,
                attribution: `Internet Image (${img.sourceDomain})`,
              },
            };
          }
          break;
        } catch (err: any) {
          markModelRateLimited(modelName, err);
          if (isTransientDemandError(err) && attempt < 2) {
            await new Promise((r) => setTimeout(r, 500));
            continue;
          }
          break;
        }
      }
      if (generatedItem) break;
    }

    if (generatedItem) {
      createdQuestions.push(generatedItem);
    }
  }

  return createdQuestions;
}
