import {
  fetchSeniorCatalogueMetaFromCloud,
  fetchSeniorCatalogueShardsFromCloud,
  claimSeniorCatalogueSyncLease,
  saveSeniorCatalogueToCloud,
} from './firebase';

export const SENIOR_CATALOGUE_JSON_URL =
  '/assets/aistudio/ncert_curriculum_selected_subjects_classes_9_to_12_verified_1__3cf67d29.json';
const SENIOR_CATALOGUE_CACHE_KEY = 'uquiz_class9_12_catalogue_v2';
const LEGACY_CATALOGUE_CACHE_KEY = 'uquiz_class9_12_catalogue_v1';
const CLOUD_CHECK_THROTTLE_KEY = 'uquiz_catalog_cloud_check_v2';
const CLOUD_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000; // Re-check Firestore meta every 6 hours unless due
const MONTHLY_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days monthly cycle

export interface CatalogueChapter {
  number: number;
  title: string;
  titleStatus?: string;
  source?: string;
  pdfUrl?: string;
  section?: string;
}

export interface CataloguePart {
  part: string;
  chapterRange: [number, number];
}

export interface AdditionalReading {
  title: string;
  section?: string;
  titleStatus?: string;
  pdfUrl?: string;
}

export interface CatalogueBook {
  class: number;
  subject: string;
  sourceSubject?: string;
  bookTitle: string;
  bookCode: string | null;
  bookUrl?: string;
  chapterCount: number;
  chapters: CatalogueChapter[];
  parts?: CataloguePart[];
  notes?: string;
  additionalReadings?: AdditionalReading[];
  course?: string;
  academicYearPrinted?: string;
}

export interface CoverageGap {
  class: number;
  subject: string;
  status: string;
  note: string;
  identifiedBooks?: {
    title: string;
    code?: string;
    url?: string;
  }[];
}

export interface SubjectNote {
  subjects: string[];
  classes: number[];
  status: string;
  note: string;
}

export interface CatalogueMetadata {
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
    scrapedBooks?: number;
    scrapedChapters?: number;
    aiProcessedBooks?: number;
    mergedBaseBooks?: number;
  };
}

export interface SeniorCatalogueData {
  metadata: CatalogueMetadata;
  books: CatalogueBook[];
  coverageGaps?: CoverageGap[];
  subjectNotes?: SubjectNote[];
}

type CatalogueListener = (data: SeniorCatalogueData) => void;

let inMemoryCatalogue: SeniorCatalogueData | null = null;
let autoSyncPromise: Promise<SeniorCatalogueData | null> | null = null;
const catalogueListeners = new Set<CatalogueListener>();

function notifyCatalogueListeners(data: SeniorCatalogueData) {
  catalogueListeners.forEach((listener) => {
    try {
      listener(data);
    } catch {
      // ignore listener failures
    }
  });
}

export function subscribeToSeniorCatalogue(listener: CatalogueListener): () => void {
  catalogueListeners.add(listener);
  return () => {
    catalogueListeners.delete(listener);
  };
}

function persistCatalogueToLocalStorage(data: SeniorCatalogueData) {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(data);
    localStorage.setItem(SENIOR_CATALOGUE_CACHE_KEY, serialized);
    localStorage.removeItem(LEGACY_CATALOGUE_CACHE_KEY);
  } catch {
    // ignore storage quota errors
  }
}

export function getCachedSeniorCatalogue(): SeniorCatalogueData | null {
  if (inMemoryCatalogue) return inMemoryCatalogue;
  if (typeof window === 'undefined') return null;
  for (const key of [SENIOR_CATALOGUE_CACHE_KEY, LEGACY_CATALOGUE_CACHE_KEY]) {
    try {
      const cached = localStorage.getItem(key);
      if (cached) {
        const parsed = JSON.parse(cached) as SeniorCatalogueData;
        if (parsed && Array.isArray(parsed.books) && parsed.books.length > 0) {
          inMemoryCatalogue = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore parse errors
    }
  }
  return null;
}

function isPlaceholderTitle(title: string): boolean {
  const t = (title || '').trim();
  return !t || /^chapter\s+\d+$/i.test(t) || /^unit\s+\d+$/i.test(t) || /^prelims$/i.test(t);
}

/**
 * Merges synced remote books cleanly over the verified base catalog so curated Hindi
 * textbooks and verified descriptive titles are always preserved alongside new books.
 */
export function mergeSeniorCatalogues(
  base: SeniorCatalogueData | null,
  remote: SeniorCatalogueData
): SeniorCatalogueData {
  if (!base || !Array.isArray(base.books) || base.books.length === 0) {
    return remote;
  }

  const byKey = new Map<string, CatalogueBook>();
  const makeKey = (cls: number, code: string | null | undefined, title: string) => {
    if (code && code.trim()) return `c${cls}_code_${code.trim().toLowerCase()}`;
    return `c${cls}_title_${title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  };

  for (const b of base.books) {
    byKey.set(makeKey(b.class, b.bookCode, b.bookTitle), {
      ...b,
      chapters: (b.chapters || []).map((c) => ({ ...c })),
    });
  }

  for (const r of remote.books || []) {
    const key = makeKey(r.class, r.bookCode, r.bookTitle);
    const b = byKey.get(key);
    if (!b) {
      byKey.set(key, r);
      continue;
    }

    const baseChapMap = new Map<number, CatalogueChapter>();
    for (const bc of b.chapters || []) {
      baseChapMap.set(bc.number, bc);
    }

    const mergedChapters: CatalogueChapter[] = [];
    const seen = new Set<number>();

    for (const rc of r.chapters || []) {
      seen.add(rc.number);
      const bc = baseChapMap.get(rc.number);
      if (bc) {
        const keepBaseTitle =
          !isPlaceholderTitle(bc.title) &&
          (isPlaceholderTitle(rc.title) ||
            bc.titleStatus === 'verified_title' ||
            bc.titleStatus === 'verified_from_NCERT_contents_index_and_2026_27_book_contents');
        mergedChapters.push({
          ...bc,
          title: keepBaseTitle ? bc.title : rc.title,
          titleStatus: keepBaseTitle ? bc.titleStatus : rc.titleStatus,
          pdfUrl: rc.pdfUrl || bc.pdfUrl,
        });
      } else {
        mergedChapters.push(rc);
      }
    }

    for (const bc of b.chapters || []) {
      if (!seen.has(bc.number)) {
        mergedChapters.push(bc);
      }
    }

    mergedChapters.sort((a, c) => a.number - c.number);

    byKey.set(key, {
      ...b,
      bookUrl: r.bookUrl || b.bookUrl,
      sourceSubject: b.sourceSubject || r.sourceSubject,
      chapters: mergedChapters,
      chapterCount: mergedChapters.length,
    });
  }

  const books = Array.from(byKey.values()).sort((a, b) => {
    if (a.class !== b.class) return a.class - b.class;
    if (a.subject !== b.subject) return a.subject.localeCompare(b.subject);
    return a.bookTitle.localeCompare(b.bookTitle);
  });

  const totalChapters = books.reduce((sum, b) => sum + (b.chapters?.length || 0), 0);

  return {
    metadata: {
      title: remote.metadata?.title || base.metadata?.title || 'NCERT Classes 9 to 12 Curriculum Catalogue',
      academicSession: remote.metadata?.academicSession || base.metadata?.academicSession || '2026-27',
      language: remote.metadata?.language || base.metadata?.language,
      classesIncluded:
        remote.metadata?.classesIncluded?.length
          ? remote.metadata.classesIncluded
          : base.metadata?.classesIncluded?.length
            ? base.metadata.classesIncluded
            : [9, 10, 11, 12],
      requestedSubjects:
        remote.metadata?.requestedSubjects?.length
          ? remote.metadata.requestedSubjects
          : base.metadata?.requestedSubjects?.length
            ? base.metadata.requestedSubjects
            : ['Mathematics', 'SST', 'Science', 'Hindi', 'English', 'IT'],
      unverifiedChapterTitleCount:
        remote.metadata?.unverifiedChapterTitleCount ?? base.metadata?.unverifiedChapterTitleCount,
      lastSyncedAt: remote.metadata?.lastSyncedAt || base.metadata?.lastSyncedAt,
      lastSyncedTimestamp: remote.metadata?.lastSyncedTimestamp ?? base.metadata?.lastSyncedTimestamp,
      nextSyncTimestamp: remote.metadata?.nextSyncTimestamp ?? base.metadata?.nextSyncTimestamp,
      syncSourceUrl: remote.metadata?.syncSourceUrl || base.metadata?.syncSourceUrl,
      syncStats: remote.metadata?.syncStats || base.metadata?.syncStats,
      includedBookCount: books.length,
      chapterSlotCount: totalChapters,
      importantLimitations:
        remote.metadata?.importantLimitations?.length
          ? remote.metadata.importantLimitations
          : base.metadata?.importantLimitations || [],
    },
    books,
    coverageGaps:
      remote.coverageGaps?.length ? remote.coverageGaps : base.coverageGaps || [],
    subjectNotes:
      remote.subjectNotes?.length ? remote.subjectNotes : base.subjectNotes || [],
  };
}

export async function fetchBundledBaseCatalogue(): Promise<SeniorCatalogueData> {
  const response = await fetch(SENIOR_CATALOGUE_JSON_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Unable to load Class 9-12 syllabus file (HTTP ${response.status}).`);
  }
  const rawText = await response.text();
  if (rawText.trimStart().startsWith('<')) {
    throw new Error('Syllabus endpoint returned HTML instead of JSON.');
  }
  const parsed = JSON.parse(rawText) as SeniorCatalogueData;
  if (!parsed || !Array.isArray(parsed.books)) {
    throw new Error('Class 9-12 syllabus file format is invalid.');
  }
  return parsed;
}

export async function fetchSeniorCatalogue(): Promise<SeniorCatalogueData> {
  const cached = getCachedSeniorCatalogue();
  if (cached && cached.metadata?.lastSyncedTimestamp) {
    // Kick off non-blocking monthly cloud freshness check in the background
    ensureMonthlyCatalogueAutoSync().catch(() => {});
    return cached;
  }

  // Try cloud catalogue first, always merging smoothly with bundled base JSON
  const [baseResult, metaResult] = await Promise.allSettled([
    fetchBundledBaseCatalogue(),
    fetchSeniorCatalogueMetaFromCloud(),
  ]);

  const baseData = baseResult.status === 'fulfilled' ? baseResult.value : cached;
  const cloudMeta = metaResult.status === 'fulfilled' ? metaResult.value : null;

  if (cloudMeta && cloudMeta.lastSyncedTimestamp) {
    const cloudBooks = await fetchSeniorCatalogueShardsFromCloud().catch(() => null);
    if (cloudBooks && cloudBooks.length > 0) {
      const merged = mergeSeniorCatalogues(baseData, {
        metadata: {
          ...(baseData?.metadata || {
            title: 'NCERT Classes 9 to 12 Curriculum Catalogue',
            academicSession: '2026-27',
            classesIncluded: [9, 10, 11, 12],
            requestedSubjects: ['Mathematics', 'SST', 'Science', 'Hindi', 'English', 'IT'],
            includedBookCount: cloudBooks.length,
            chapterSlotCount: 0,
            importantLimitations: [],
          }),
          ...(cloudMeta.metadata || {}),
          lastSyncedAt: cloudMeta.lastSyncedAt,
          lastSyncedTimestamp: cloudMeta.lastSyncedTimestamp,
          nextSyncTimestamp: cloudMeta.nextSyncTimestamp,
        },
        books: cloudBooks,
        coverageGaps: cloudMeta.coverageGaps,
        subjectNotes: cloudMeta.subjectNotes,
      });
      inMemoryCatalogue = merged;
      persistCatalogueToLocalStorage(merged);
      notifyCatalogueListeners(merged);
      ensureMonthlyCatalogueAutoSync().catch(() => {});
      return merged;
    }
  }

  if (baseData) {
    inMemoryCatalogue = baseData;
    persistCatalogueToLocalStorage(baseData);
    notifyCatalogueListeners(baseData);
    ensureMonthlyCatalogueAutoSync().catch(() => {});
    return baseData;
  }

  throw new Error('Could not load the Class 9-12 syllabus catalogue.');
}

async function runClassBatchSyncRequest(targetClass: number): Promise<SeniorCatalogueData> {
  const response = await fetch('/api/catalog-sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ targetClass }),
  });

  const text = await response.text();
  if (!text || text.trimStart().startsWith('<')) {
    throw new Error(`Catalog sync endpoint for Class ${targetClass} returned HTML instead of JSON.`);
  }
  const payload = JSON.parse(text);
  if (!response.ok || !payload?.success || !payload?.catalogue) {
    throw new Error(payload?.error || `Catalog sync failed for Class ${targetClass}.`);
  }
  return payload.catalogue as SeniorCatalogueData;
}

/**
 * Automatic Monthly Sync Scheduler:
 * Runs silently on app boot/catalog view. Checks Firestore nextSyncTimestamp (every 30 days),
 * coordinates via a Firestore lease so duplicate syncs don't fire, scrapes ncert-books.vercel.app
 * through internal U-Quiz API + Gemini formatting, saves to Firestore + local cache, and updates UI live.
 */
export async function ensureMonthlyCatalogueAutoSync(force: boolean = false): Promise<SeniorCatalogueData | null> {
  if (typeof window === 'undefined' || !navigator.onLine) return null;
  if (autoSyncPromise) return autoSyncPromise;

  autoSyncPromise = (async () => {
    try {
      const now = Date.now();
      const cached = getCachedSeniorCatalogue();

      // Throttle routine cloud metadata checks so repeated page visits don't burn read quota
      if (!force) {
        try {
          const checkMetaRaw = localStorage.getItem(CLOUD_CHECK_THROTTLE_KEY);
          if (checkMetaRaw) {
            const checkMeta = JSON.parse(checkMetaRaw) as {
              checkedAt: number;
              nextSyncTimestamp?: number;
            };
            if (
              checkMeta?.checkedAt &&
              now - checkMeta.checkedAt < CLOUD_CHECK_INTERVAL_MS &&
              (!checkMeta.nextSyncTimestamp || now < checkMeta.nextSyncTimestamp) &&
              cached?.metadata?.lastSyncedTimestamp
            ) {
              return cached;
            }
          }
        } catch {
          // ignore localStorage check errors
        }
      }

      const cloudMeta = await fetchSeniorCatalogueMetaFromCloud();
      const baseData = await fetchBundledBaseCatalogue().catch(() => cached);

      // 1. If Firestore already holds a newer monthly snapshot than our local cache, hydrate from cloud
      if (
        !force &&
        cloudMeta &&
        cloudMeta.lastSyncedTimestamp &&
        now < (cloudMeta.nextSyncTimestamp || cloudMeta.lastSyncedTimestamp + MONTHLY_INTERVAL_MS)
      ) {
        try {
          localStorage.setItem(
            CLOUD_CHECK_THROTTLE_KEY,
            JSON.stringify({
              checkedAt: now,
              nextSyncTimestamp: cloudMeta.nextSyncTimestamp,
            })
          );
        } catch {
          // ignore
        }

        if (
          !cached?.metadata?.lastSyncedTimestamp ||
          cloudMeta.lastSyncedTimestamp > cached.metadata.lastSyncedTimestamp
        ) {
          const cloudBooks = await fetchSeniorCatalogueShardsFromCloud();
          if (cloudBooks && cloudBooks.length > 0) {
            const hydrated = mergeSeniorCatalogues(baseData, {
              metadata: {
                ...(baseData?.metadata || {
                  title: 'NCERT Classes 9 to 12 Curriculum Catalogue',
                  academicSession: '2026-27',
                  classesIncluded: [9, 10, 11, 12],
                  requestedSubjects: ['Mathematics', 'SST', 'Science', 'Hindi', 'English', 'IT'],
                  includedBookCount: cloudBooks.length,
                  chapterSlotCount: 0,
                  importantLimitations: [],
                }),
                ...(cloudMeta.metadata || {}),
                lastSyncedAt: cloudMeta.lastSyncedAt,
                lastSyncedTimestamp: cloudMeta.lastSyncedTimestamp,
                nextSyncTimestamp: cloudMeta.nextSyncTimestamp,
              },
              books: cloudBooks,
              coverageGaps: cloudMeta.coverageGaps,
              subjectNotes: cloudMeta.subjectNotes,
            });
            inMemoryCatalogue = hydrated;
            persistCatalogueToLocalStorage(hydrated);
            notifyCatalogueListeners(hydrated);
            return hydrated;
          }
        }
        return cached || null;
      }

      // 2. Otherwise, monthly refresh is due (or initial sync hasn't run yet)
      const isDue =
        force ||
        !cloudMeta ||
        !cloudMeta.lastSyncedTimestamp ||
        now >= (cloudMeta.nextSyncTimestamp || cloudMeta.lastSyncedTimestamp + MONTHLY_INTERVAL_MS);

      if (!isDue) return cached || null;

      const holderId = `bot_${now}_${Math.random().toString(36).slice(2, 7)}`;
      const leaseGranted = await claimSeniorCatalogueSyncLease(holderId, 180000);
      if (!leaseGranted && !force) {
        return cached || null;
      }

      // Run per-class sync batches (2 concurrent at a time) so every call stays ultra-fast (<15s)
      const classesToSync = [9, 10, 11, 12];
      const syncedBooks: CatalogueBook[] = [];
      let latestMeta: CatalogueMetadata | null = null;
      let totalScrapedBooks = 0;
      let totalScrapedChapters = 0;
      let totalAiBooks = 0;

      for (let i = 0; i < classesToSync.length; i += 2) {
        const pair = classesToSync.slice(i, i + 2);
        const pairResults = await Promise.all(
          pair.map((cls) => runClassBatchSyncRequest(cls))
        );
        for (const res of pairResults) {
          syncedBooks.push(...(res.books || []));
          latestMeta = res.metadata || latestMeta;
          totalScrapedBooks += res.metadata?.syncStats?.scrapedBooks || 0;
          totalScrapedChapters += res.metadata?.syncStats?.scrapedChapters || 0;
          totalAiBooks += res.metadata?.syncStats?.aiProcessedBooks || 0;
        }
      }

      if (syncedBooks.length === 0) {
        return cached || null;
      }

      const syncDoneTs = Date.now();
      const nextSyncTs = syncDoneTs + MONTHLY_INTERVAL_MS;

      const assembledRemote: SeniorCatalogueData = {
        metadata: {
          ...(latestMeta || {
            title: 'NCERT Classes 9 to 12 Curriculum Catalogue',
            academicSession: '2026-27',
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
            includedBookCount: syncedBooks.length,
            chapterSlotCount: 0,
            importantLimitations: [],
          }),
          lastSyncedAt: new Date(syncDoneTs).toISOString(),
          lastSyncedTimestamp: syncDoneTs,
          nextSyncTimestamp: nextSyncTs,
          syncSourceUrl: 'https://ncert-books.vercel.app',
          syncStats: {
            scrapedBooks: totalScrapedBooks,
            scrapedChapters: totalScrapedChapters,
            aiProcessedBooks: totalAiBooks,
            mergedBaseBooks: baseData?.books?.length || 0,
          },
        },
        books: syncedBooks,
        coverageGaps: baseData?.coverageGaps || [],
        subjectNotes: baseData?.subjectNotes || [],
      };

      const finalMerged = mergeSeniorCatalogues(baseData, assembledRemote);

      // Persist updated JSON database to Firestore + localStorage
      await saveSeniorCatalogueToCloud(finalMerged).catch((err) => {
        console.warn('[seniorCatalogue] Cloud save notice:', err);
      });

      inMemoryCatalogue = finalMerged;
      persistCatalogueToLocalStorage(finalMerged);
      try {
        localStorage.setItem(
          CLOUD_CHECK_THROTTLE_KEY,
          JSON.stringify({
            checkedAt: syncDoneTs,
            nextSyncTimestamp: nextSyncTs,
          })
        );
      } catch {
        // ignore
      }

      notifyCatalogueListeners(finalMerged);
      return finalMerged;
    } catch (err) {
      console.warn('[seniorCatalogue] Background monthly sync notice:', err);
      try {
        // Back off 2 hours on failure so repeated page reloads do not retry a failing/rate-limited sync
        localStorage.setItem(
          CLOUD_CHECK_THROTTLE_KEY,
          JSON.stringify({
            checkedAt: Date.now(),
            nextSyncTimestamp: Date.now() + 2 * 60 * 60 * 1000,
          })
        );
      } catch {
        // ignore storage errors
      }
      return null;
    } finally {
      autoSyncPromise = null;
    }
  })();

  return autoSyncPromise;
}

export function formatCatalogueStatusLabel(status?: string): string {
  if (!status) return 'Verified';
  if (status === 'verified_in_official_NCERT_syllabus') return 'Syllabus Sequence';
  if (status === 'verified_from_NCERT_contents_index_and_2026_27_book_contents') return 'NCERT Index + 2026-27';
  if (status === 'verified_title') return 'NCERT Verified';
  if (status === 'synced_and_enriched') return 'Catalogue Synced';
  if (status === 'ncert_web_synced') return 'Official NCERT Index';
  return status.replace(/_/g, ' ');
}

export function getCatalogueBookPartLabel(book: CatalogueBook, chapterNum: number): string | null {
  if (!Array.isArray(book.parts) || book.parts.length === 0) return null;
  const match = book.parts.find(
    (p) =>
      Array.isArray(p.chapterRange) &&
      p.chapterRange.length === 2 &&
      chapterNum >= p.chapterRange[0] &&
      chapterNum <= p.chapterRange[1]
  );
  return match ? match.part : null;
}

export function formatCatalogueChapterTopic(book: CatalogueBook, ch: CatalogueChapter): string {
  const partLabel = getCatalogueBookPartLabel(book, ch.number);
  const prefix = partLabel ? `[${partLabel}] ` : ch.section ? `[${ch.section}] ` : '';
  return `${prefix}Ch. ${ch.number}: ${ch.title}`;
}

export function formatCatalogueSubjectLabel(book: CatalogueBook): string {
  const discipline =
    book.sourceSubject && book.sourceSubject !== book.subject
      ? `${book.subject} (${book.sourceSubject})`
      : book.subject;
  const courseTag = book.course ? ` · ${book.course}` : '';
  return `${discipline}${courseTag} — ${book.bookTitle}`;
}

export const INTEGRATED_GRAMMAR_TOPICS: Record<'Hindi Grammar' | 'English Grammar', string[]> = {
  'Hindi Grammar': [
    'उपसर्ग और प्रत्यय (Prefixes & Suffixes)',
    'समास (Compounds & Classification)',
    'अलंकार (Figures of Speech)',
    'विशेषण, क्रिया और क्रिया-विशेषण',
    'वाक्य-विवेचन और वाक्य-रूपांतरण (Sentence Analysis)',
    'पद-परिचय और वाच्य (Syntax & Voice)',
    'मुहावरे और लोकोक्तियाँ (Idioms & Proverbs)',
    'रचनात्मक लेखन एवं अपठित गद्यांश (Writing & Comprehension)',
  ],
  'English Grammar': [
    'Tenses and Sequence of Tenses',
    'Modals and Auxiliary Verbs',
    'Subject-Verb Concord',
    'Determiners and Prepositions',
    'Clauses (Noun, Relative and Adverb Clauses)',
    'Reported Speech (Statements, Questions and Commands)',
    'Active and Passive Voice Transformation',
    'Integrated Editing, Omission and Gap Filling',
  ],
};
