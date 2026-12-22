import fs from 'fs';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  getOrderedCandidateModels,
  isTransientDemandError,
  markModelRateLimited,
} from './_geminiModels.js';

export const SOURCE_CATALOG_URL = 'https://ncert-books.vercel.app';
const TMP_CACHE_FILE = '/tmp/uquiz_senior_catalogue_sync_cache.json';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours warm cache on server

export interface ScrapedRawChapter {
  index: number;
  title: string;
  pdfUrl?: string;
}

export interface ScrapedRawBook {
  id: string;
  class: number;
  subject: string;
  title: string;
  ncertBookCode?: string | null;
  ncertBookUrl?: string;
  chapters: ScrapedRawChapter[];
}

export interface SyncedChapter {
  number: number;
  title: string;
  titleStatus?: string;
  source?: string;
  pdfUrl?: string;
  section?: string;
}

export interface SyncedAdditionalReading {
  title: string;
  section?: string;
  titleStatus?: string;
  pdfUrl?: string;
}

export interface SyncedBook {
  class: number;
  subject: string;
  sourceSubject?: string;
  bookTitle: string;
  bookCode: string | null;
  bookUrl?: string;
  chapterCount: number;
  chapters: SyncedChapter[];
  parts?: { part: string; chapterRange: [number, number] }[];
  notes?: string;
  additionalReadings?: SyncedAdditionalReading[];
  course?: string;
  academicYearPrinted?: string;
}

export interface SeniorCataloguePayload {
  metadata: {
    title: string;
    academicSession: string;
    language?: string;
    classesIncluded: number[];
    requestedSubjects: string[];
    includedBookCount: number;
    chapterSlotCount: number;
    unverifiedChapterTitleCount?: number;
    importantLimitations: string[];
    lastSyncedAt?: string;
    lastSyncedTimestamp?: number;
    nextSyncTimestamp?: number;
    syncSourceUrl?: string;
    syncStats?: {
      scrapedBooks: number;
      scrapedChapters: number;
      aiProcessedBooks: number;
      mergedBaseBooks: number;
    };
  };
  books: SyncedBook[];
  coverageGaps?: any[];
  subjectNotes?: any[];
}

let cachedSyncClient: GoogleGenAI | null = null;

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
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedSyncClient) {
    cachedSyncClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedSyncClient;
}

function isPlaceholderChapterTitle(title: string): boolean {
  const t = (title || '').trim();
  return !t || /^chapter\s+\d+$/i.test(t) || /^unit\s+\d+$/i.test(t) || /^prelims$/i.test(t);
}

function inferChapterNumber(ch: ScrapedRawChapter, fallbackIndex: number): number | null {
  const title = (ch.title || '').trim();
  const pdf = (ch.pdfUrl || '').trim();
  if (/^prelims$/i.test(title) || /ps\.pdf$/i.test(pdf)) {
    return null; // Prelims is stored separately or omitted from numbered chapters
  }
  const pdfNumMatch = pdf.match(/(\d{2,3})\.pdf$/i);
  if (pdfNumMatch) {
    const parsed = parseInt(pdfNumMatch[1], 10);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 60) {
      return parsed;
    }
  }
  const titleNumMatch = title.match(/^chapter\s+(\d+)/i);
  if (titleNumMatch) {
    const parsed = parseInt(titleNumMatch[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return fallbackIndex;
}

function mapCanonicalSubject(rawSubject: string, classNum: number): { subject: string; sourceSubject: string } {
  const s = (rawSubject || '').trim();
  const lower = s.toLowerCase();

  if (lower === 'mathematics' || lower === 'maths') {
    return { subject: 'Mathematics', sourceSubject: 'Mathematics' };
  }
  if (lower === 'science') {
    return { subject: 'Science', sourceSubject: 'Science' };
  }
  if (lower === 'physics' || lower === 'chemistry' || lower === 'biology' || lower === 'biotechnology') {
    return { subject: 'Science', sourceSubject: s };
  }
  if (
    lower === 'social science' ||
    lower === 'history' ||
    lower === 'geography' ||
    lower === 'political science' ||
    lower === 'economics'
  ) {
    return { subject: 'SST', sourceSubject: s };
  }
  if (lower === 'english') {
    return { subject: 'English', sourceSubject: 'English' };
  }
  if (lower === 'hindi') {
    return { subject: 'Hindi', sourceSubject: 'Hindi' };
  }
  if (
    lower === 'vocational' ||
    lower === 'skill education' ||
    lower === 'computer science' ||
    lower === 'informatics practices' ||
    lower.includes('computers and communication')
  ) {
    return { subject: 'IT', sourceSubject: s };
  }

  return {
    subject: s || `Class ${classNum} Elective`,
    sourceSubject: s || `Class ${classNum} Elective`,
  };
}

/**
 * Extracts a balanced JSON array substring starting at `arrayStartIdx`
 */
function extractBalancedJsonArray(source: string, arrayStartIdx: number): string | null {
  if (arrayStartIdx < 0 || arrayStartIdx >= source.length || source[arrayStartIdx] !== '[') {
    return null;
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = arrayStartIdx; i < source.length; i++) {
    const ch = source[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (ch === '[' || ch === '{') depth++;
      else if (ch === ']' || ch === '}') {
        depth--;
        if (depth === 0) {
          return source.slice(arrayStartIdx, i + 1);
        }
      }
    }
  }
  return null;
}

/**
 * Scrapes `https://ncert-books.vercel.app` using its Next.js App Router RSC payload (`__next_f`)
 * with resilient HTML/sitemap fallback if the upstream markup structure evolves.
 */
export async function scrapeNcertBooksPortal(
  sourceUrl: string = SOURCE_CATALOG_URL
): Promise<ScrapedRawBook[]> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 16000);

  let html = '';
  try {
    const response = await fetch(sourceUrl, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; UQuizCatalogBot/2.0; +https://uquizzes.vercel.app)',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch ${sourceUrl} (HTTP ${response.status}).`);
    }
    html = await response.text();
  } finally {
    clearTimeout(timeoutId);
  }

  // Primary Strategy: Parse Next.js __next_f React Server Component flight stream
  const scriptMatches = Array.from(
    html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)
  );
  let combinedRsc = '';
  for (const m of scriptMatches) {
    try {
      combinedRsc += JSON.parse(`"${m[1]}"`);
    } catch {
      // Fallback partial unescape if single chunk ends mid-token
      combinedRsc += m[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    }
  }

  const booksKeyPatterns = ['"books":[{', '"books": [{'];
  for (const haystack of [combinedRsc, html]) {
    if (!haystack) continue;
    for (const marker of booksKeyPatterns) {
      const markerIdx = haystack.indexOf(marker);
      if (markerIdx !== -1) {
        const arrStart = haystack.indexOf('[', markerIdx);
        const arrSlice = extractBalancedJsonArray(haystack, arrStart);
        if (arrSlice) {
          try {
            const parsed = JSON.parse(arrSlice) as ScrapedRawBook[];
            if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.title) {
              return parsed.filter(
                (b) =>
                  b &&
                  Number(b.class) >= 9 &&
                  Number(b.class) <= 12 &&
                  typeof b.title === 'string' &&
                  Array.isArray(b.chapters)
              );
            }
          } catch {
            // Try next haystack/strategy
          }
        }
      }
    }
  }

  // Secondary Fallback: Parse sitemap.xml book entries if RSC marker changes in a future site rebuild
  try {
    const smRes = await fetch(`${sourceUrl.replace(/\/+$/, '')}/sitemap.xml`, {
      headers: { Accept: 'application/xml,text/xml' },
    });
    if (smRes.ok) {
      const xml = await smRes.text();
      const bookUrls = Array.from(
        xml.matchAll(/<loc>(https?:\/\/[^<]+\/books\/class-(\d+)-([a-z0-9]+))<\/loc>/gi)
      );
      if (bookUrls.length > 0) {
        return bookUrls.map((m) => ({
          id: `class-${m[2]}-${m[3]}`,
          class: Number(m[2]),
          subject: 'NCERT Textbook',
          title: `NCERT ${m[3].toUpperCase()}`,
          ncertBookCode: m[3],
          ncertBookUrl: m[1],
          chapters: [],
        }));
      }
    }
  } catch {
    // ignore secondary fallback errors
  }

  throw new Error(
    `Could not locate catalog dataset in ${sourceUrl}. The upstream page structure may have changed.`
  );
}

/**
 * Loads the bundled verified Class 9-12 JSON catalog from disk when available.
 */
export function loadBundledBaseCatalogue(): SeniorCataloguePayload | null {
  const candidates = [
    path.join(
      process.cwd(),
      'public',
      'assets',
      'aistudio',
      'ncert_curriculum_selected_subjects_classes_9_to_12_verified_1__3cf67d29.json'
    ),
    path.join(
      process.cwd(),
      'dist',
      'assets',
      'aistudio',
      'ncert_curriculum_selected_subjects_classes_9_to_12_verified_1__3cf67d29.json'
    ),
  ];

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw) as SeniorCataloguePayload;
        if (parsed && Array.isArray(parsed.books)) {
          return parsed;
        }
      }
    } catch {
      // continue to next candidate
    }
  }
  return null;
}

/**
 * Sends a batch of complete scraped books to U-Quiz's internal Gemini AI (`gemini-3.5-flash-lite`
 * with quota-aware `gemini-4-hydrogen` fallback) and receives normalized + enriched JSON database entries.
 */
async function processScrapedBatchWithAI(
  ai: GoogleGenAI,
  scrapedBatch: ScrapedRawBook[]
): Promise<Map<string, { subject?: string; sourceSubject?: string; bookTitle?: string; notes?: string; chapters: { number: number; title: string }[] }>> {
  const payloadForAI = scrapedBatch.map((b) => {
    let seq = 1;
    const mappedChapters: { number: number; scrapedTitle: string }[] = [];
    for (const ch of b.chapters || []) {
      const chNum = inferChapterNumber(ch, seq);
      if (chNum === null) continue;
      mappedChapters.push({
        number: chNum,
        scrapedTitle: ch.title,
      });
      seq = Math.max(seq + 1, chNum + 1);
    }
    return {
      id: b.id,
      class: b.class,
      subject: b.subject,
      title: b.title,
      ncertBookCode: b.ncertBookCode || null,
      chapters: mappedChapters,
    };
  });

  const prompt = `You are updating the official Class 9 to 12 NCERT curriculum database for an exam assessment platform.
Below is the COMPLETE raw scraped data extracted from ncert-books.vercel.app for this batch of textbooks:

${JSON.stringify(payloadForAI)}

TASK:
1. Convert every textbook in the input into clean structured JSON. Keep the exact "id" for each book.
2. Normalize "subject" into our catalog groups where applicable:
   - Mathematics -> "Mathematics"
   - Science, Physics, Chemistry, Biology, Biotechnology -> "Science" (keep exact original like "Physics", "Chemistry", "Biology" in "sourceSubject")
   - Social Science, History, Geography, Political Science, Economics -> "SST" (keep exact original in "sourceSubject")
   - English -> "English"
   - Hindi -> "Hindi"
   - Vocational, Skill Education, Computer Science, Informatics Practices, Computers and Communication Technology -> "IT" (keep exact original in "sourceSubject")
   - All other subjects (Accountancy, Business Studies, Psychology, Sociology, Arts, Fine Art, Home Science, Heritage Crafts, Graphics design, Health and Physical Education, etc.) -> keep their clean subject name in both "subject" and "sourceSubject".
3. CHAPTER TITLE ENRICHMENT: Notice many scraped chapters only have generic placeholder names like "Chapter 1", "Chapter 2", etc. Whenever "scrapedTitle" is already descriptive, keep it verbatim. Whenever "scrapedTitle" is just "Chapter N" and you know the exact official NCERT textbook chapter title for that NCERT book (using its class, subject, title, ncertBookCode, and chapter number), provide the official NCERT chapter title; otherwise keep "Chapter N".
4. Never drop or invent extra chapter numbers—preserve the exact chapter numbers from each book's "chapters" array.`;

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      books: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            subject: { type: Type.STRING },
            sourceSubject: { type: Type.STRING },
            bookTitle: { type: Type.STRING },
            notes: { type: Type.STRING },
            chapters: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  number: { type: Type.INTEGER },
                  title: { type: Type.STRING },
                },
                required: ['number', 'title'],
              },
            },
          },
          required: ['id', 'subject', 'bookTitle', 'chapters'],
        },
      },
    },
    required: ['books'],
  };

  const resultMap = new Map<
    string,
    {
      subject?: string;
      sourceSubject?: string;
      bookTitle?: string;
      notes?: string;
      chapters: { number: number; title: string }[];
    }
  >();

  const modelsToTry = getOrderedCandidateModels(['gemini-3.5-flash-lite', 'gemini-4-hydrogen']);
  let lastError: any = null;

  for (const modelName of modelsToTry) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutMs = modelName === 'gemini-4-hydrogen' ? 24000 : 18000;
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            ...(modelName === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            responseMimeType: 'application/json',
            responseSchema,
            abortSignal: controller.signal,
          },
        });
        clearTimeout(timer);

        const text = (response.text || '').trim();
        if (!text) {
          throw new Error(`Empty response from ${modelName}`);
        }
        const parsed = JSON.parse(text) as {
          books?: {
            id: string;
            subject: string;
            sourceSubject?: string;
            bookTitle: string;
            notes?: string;
            chapters: { number: number; title: string }[];
          }[];
        };
        if (Array.isArray(parsed?.books)) {
          for (const item of parsed.books) {
            if (item && item.id) {
              resultMap.set(item.id, item);
            }
          }
          return resultMap;
        }
        break;
      } catch (err: any) {
        lastError = err;
        markModelRateLimited(modelName, err);
        if (isTransientDemandError(err) && attempt < 2) {
          await new Promise((r) => setTimeout(r, 700 + Math.floor(Math.random() * 300)));
          continue;
        }
        break;
      }
    }
  }

  if (lastError) {
    throw lastError;
  }

  return resultMap;
}

/**
 * Safely merges synced remote books with the verified local base catalog
 * so verified descriptive titles and Hindi medium textbooks are never lost.
 */
export function mergeSyncedBooksWithBase(
  remoteBooks: SyncedBook[],
  baseCatalogue: SeniorCataloguePayload | null,
  scrapeStats: { scrapedBooks: number; scrapedChapters: number; aiProcessedBooks: number },
  targetClass?: number
): SeniorCataloguePayload {
  const baseBooks = Array.isArray(baseCatalogue?.books) ? baseCatalogue!.books : [];

  const mergedByKey = new Map<string, SyncedBook>();
  const makeBookKey = (cls: number, code: string | null | undefined, title: string) => {
    if (code && code.trim()) return `c${cls}_code_${code.trim().toLowerCase()}`;
    return `c${cls}_title_${title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  };

  // Seed with verified base books (preserving Hindi, additionalReadings, parts, etc.)
  for (const base of baseBooks) {
    if (targetClass !== undefined && base.class !== targetClass) continue;
    const key = makeBookKey(base.class, base.bookCode, base.bookTitle);
    mergedByKey.set(key, {
      ...base,
      chapters: (base.chapters || []).map((ch) => ({ ...ch })),
    });
  }

  // Merge updated / new books scraped from ncert-books.vercel.app + AI enrichment
  for (const remote of remoteBooks) {
    if (targetClass !== undefined && remote.class !== targetClass) continue;
    const key = makeBookKey(remote.class, remote.bookCode, remote.bookTitle);
    const existing = mergedByKey.get(key);

    if (!existing) {
      mergedByKey.set(key, remote);
      continue;
    }

    const existingChaptersByNum = new Map<number, SyncedChapter>();
    for (const ch of existing.chapters || []) {
      existingChaptersByNum.set(ch.number, ch);
    }

    const mergedChapters: SyncedChapter[] = [];
    const seenNums = new Set<number>();

    for (const rCh of remote.chapters || []) {
      seenNums.add(rCh.number);
      const bCh = existingChaptersByNum.get(rCh.number);
      if (bCh) {
        const useBaseTitle =
          !isPlaceholderChapterTitle(bCh.title) &&
          (isPlaceholderChapterTitle(rCh.title) ||
            bCh.titleStatus === 'verified_title' ||
            bCh.titleStatus === 'verified_from_NCERT_contents_index_and_2026_27_book_contents');
        mergedChapters.push({
          ...bCh,
          title: useBaseTitle ? bCh.title : rCh.title,
          titleStatus: useBaseTitle ? bCh.titleStatus : rCh.titleStatus || 'ncert_web_synced',
          pdfUrl: rCh.pdfUrl || bCh.pdfUrl,
        });
      } else {
        mergedChapters.push(rCh);
      }
    }

    for (const bCh of existing.chapters || []) {
      if (!seenNums.has(bCh.number)) {
        mergedChapters.push(bCh);
      }
    }

    mergedChapters.sort((a, b) => a.number - b.number);

    mergedByKey.set(key, {
      ...existing,
      bookUrl: remote.bookUrl || existing.bookUrl,
      sourceSubject: existing.sourceSubject || remote.sourceSubject,
      chapters: mergedChapters,
      chapterCount: mergedChapters.length,
    });
  }

  const finalBooks = Array.from(mergedByKey.values()).sort((a, b) => {
    if (a.class !== b.class) return a.class - b.class;
    if (a.subject !== b.subject) return a.subject.localeCompare(b.subject);
    return a.bookTitle.localeCompare(b.bookTitle);
  });

  const nowTs = Date.now();
  const nextSyncTs = nowTs + 30 * 24 * 60 * 60 * 1000; // 30 days monthly cycle
  const totalChapters = finalBooks.reduce((sum, b) => sum + (b.chapters?.length || 0), 0);

  return {
    metadata: {
      title:
        baseCatalogue?.metadata?.title ||
        'NCERT Classes 9 to 12 Curriculum Catalogue',
      academicSession: baseCatalogue?.metadata?.academicSession || '2026-27 Academic Session',
      language: 'English + Hindi NCERT Subjects',
      classesIncluded: [9, 10, 11, 12],
      requestedSubjects: [
        'Mathematics',
        'SST',
        'Science',
        'Hindi',
        'English',
        'Hindi Grammar',
        'English Grammar',
        'IT',
      ],
      includedBookCount: finalBooks.length,
      chapterSlotCount: totalChapters,
      importantLimitations: [
        ...(baseCatalogue?.metadata?.importantLimitations || []),
        `Synced automatically from ${SOURCE_CATALOG_URL} (${scrapeStats.scrapedBooks} source books, ${scrapeStats.scrapedChapters} source chapters).`,
      ].slice(0, 6),
      lastSyncedAt: new Date(nowTs).toISOString(),
      lastSyncedTimestamp: nowTs,
      nextSyncTimestamp: nextSyncTs,
      syncSourceUrl: SOURCE_CATALOG_URL,
      syncStats: {
        scrapedBooks: scrapeStats.scrapedBooks,
        scrapedChapters: scrapeStats.scrapedChapters,
        aiProcessedBooks: scrapeStats.aiProcessedBooks,
        mergedBaseBooks: baseBooks.length,
      },
    },
    books: finalBooks,
    coverageGaps: baseCatalogue?.coverageGaps || [],
    subjectNotes: baseCatalogue?.subjectNotes || [],
  };
}

/**
 * Full pipeline: Scrapes ncert-books.vercel.app -> sends complete scraped data
 * to U-Quiz internal Gemini AI in compact sequential batches -> returns structured JSON database.
 */
export async function runCatalogSyncPipeline(options?: {
  targetClass?: number;
  force?: boolean;
}): Promise<SeniorCataloguePayload> {
  const targetClass =
    options?.targetClass && [9, 10, 11, 12].includes(Number(options.targetClass))
      ? Number(options.targetClass)
      : undefined;

  // Check warm server cache for unforced sync requests (supports both full and per-class slices)
  if (!options?.force) {
    try {
      if (fs.existsSync(TMP_CACHE_FILE)) {
        const rawCache = fs.readFileSync(TMP_CACHE_FILE, 'utf8');
        const parsedCache = JSON.parse(rawCache) as SeniorCataloguePayload;
        if (
          parsedCache?.metadata?.lastSyncedTimestamp &&
          Date.now() - parsedCache.metadata.lastSyncedTimestamp < CACHE_TTL_MS &&
          Array.isArray(parsedCache.books) &&
          parsedCache.books.length > 0
        ) {
          if (!targetClass) {
            return parsedCache;
          }
          const classBooks = parsedCache.books.filter((b) => Number(b.class) === targetClass);
          if (classBooks.length > 0) {
            const chapterCount = classBooks.reduce((sum, b) => sum + (b.chapters?.length || 0), 0);
            return {
              ...parsedCache,
              metadata: {
                ...parsedCache.metadata,
                includedBookCount: classBooks.length,
                chapterSlotCount: chapterCount,
              },
              books: classBooks,
            };
          }
        }
      }
    } catch {
      // Proceed with fresh sync
    }
  }

  const scrapedAll = await scrapeNcertBooksPortal(SOURCE_CATALOG_URL);
  const filteredScraped =
    targetClass !== undefined
      ? scrapedAll.filter((b) => b.class === targetClass)
      : scrapedAll;

  const scrapedChapterTotal = filteredScraped.reduce(
    (sum, b) => sum + (Array.isArray(b.chapters) ? b.chapters.length : 0),
    0
  );

  // Compact prompt (no bulky PDF URLs) allows ~32 books per request (1 call per class!) sequentially
  const BATCH_SIZE = 32;
  const batches: ScrapedRawBook[][] = [];
  for (let i = 0; i < filteredScraped.length; i += BATCH_SIZE) {
    batches.push(filteredScraped.slice(i, i + BATCH_SIZE));
  }

  const ai = getAIClient();
  const aiLookup = new Map<
    string,
    {
      subject?: string;
      sourceSubject?: string;
      bookTitle?: string;
      notes?: string;
      chapters: { number: number; title: string }[];
    }
  >();

  // Sequential execution avoids concurrent 429 rate-limit spikes on Free Tier keys
  for (const batch of batches) {
    const batchMap = await processScrapedBatchWithAI(ai, batch);
    batchMap.forEach((val, key) => aiLookup.set(key, val));
  }

  // Convert scraped books + AI enrichment into SyncedBook records while keeping authentic NCERT PDFs
  const remoteBooks: SyncedBook[] = filteredScraped.map((raw) => {
    const aiBook = aiLookup.get(raw.id);
    const fallbackSubjectMap = mapCanonicalSubject(raw.subject, raw.class);
    const subject = aiBook?.subject || fallbackSubjectMap.subject;
    const sourceSubject = aiBook?.sourceSubject || fallbackSubjectMap.sourceSubject;

    const aiChapterMap = new Map<number, string>();
    for (const ac of aiBook?.chapters || []) {
      if (ac && typeof ac.number === 'number' && typeof ac.title === 'string' && ac.title.trim()) {
        aiChapterMap.set(ac.number, ac.title.trim());
      }
    }

    let seq = 1;
    const chapters: SyncedChapter[] = [];
    const additionalReadings: SyncedAdditionalReading[] = [];

    for (const rCh of raw.chapters || []) {
      if (/^prelims$/i.test(rCh.title || '') || /ps\.pdf$/i.test(rCh.pdfUrl || '')) {
        if (rCh.pdfUrl) {
          additionalReadings.push({
            title: 'Prelims & Book Introduction',
            section: 'Prelims',
            titleStatus: 'ncert_web_synced',
            pdfUrl: rCh.pdfUrl,
          });
        }
        continue;
      }

      const chNum = inferChapterNumber(rCh, seq) ?? seq;
      seq = Math.max(seq + 1, chNum + 1);

      const scrapedTitle = (rCh.title || '').trim() || `Chapter ${chNum}`;
      const aiTitle = aiChapterMap.get(chNum);
      const finalTitle =
        !isPlaceholderChapterTitle(scrapedTitle)
          ? scrapedTitle
          : aiTitle && !isPlaceholderChapterTitle(aiTitle)
            ? aiTitle
            : scrapedTitle;

      const titleStatus =
        !isPlaceholderChapterTitle(scrapedTitle)
          ? 'verified_title'
          : aiTitle && !isPlaceholderChapterTitle(aiTitle)
            ? 'synced_and_enriched'
            : 'ncert_web_synced';

      chapters.push({
        number: chNum,
        title: finalTitle,
        titleStatus,
        source: SOURCE_CATALOG_URL,
        pdfUrl: rCh.pdfUrl,
      });
    }

    return {
      class: raw.class,
      subject,
      sourceSubject,
      bookTitle: aiBook?.bookTitle || raw.title,
      bookCode: raw.ncertBookCode || null,
      bookUrl: raw.ncertBookUrl || `${SOURCE_CATALOG_URL}/books/${raw.id}`,
      chapterCount: chapters.length,
      chapters,
      ...(aiBook?.notes ? { notes: aiBook.notes } : {}),
      ...(additionalReadings.length > 0 ? { additionalReadings } : {}),
    };
  });

  const baseCatalogue = loadBundledBaseCatalogue();
  const merged = mergeSyncedBooksWithBase(
    remoteBooks,
    baseCatalogue,
    {
      scrapedBooks: filteredScraped.length,
      scrapedChapters: scrapedChapterTotal,
      aiProcessedBooks: aiLookup.size,
    },
    targetClass
  );

  // Cache full payload in /tmp when running full sync
  if (!targetClass) {
    try {
      fs.writeFileSync(TMP_CACHE_FILE, JSON.stringify(merged), 'utf8');
    } catch {
      // ignore /tmp write issues on read-only environments
    }
  }

  return merged;
}
