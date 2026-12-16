import { Question, QuizConfig, QuizResultRecord, SavedQuizRecord } from '../types';
import { PRE_SAVED_BENCHMARK_QUIZZES } from '../data/presavedQuizzes';

const OFFLINE_BANK_KEY = 'uquiz_offline_quiz_bank_v1';
const MAX_CACHED_SETS = 25;

export interface CachedQuizPack {
  id: string;
  config: QuizConfig;
  questions: Question[];
  savedAt: number;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function compactQuestionForCache(q: Question): Question {
  const next: Question = {
    question: q.question,
    options: Array.isArray(q.options) ? q.options.slice(0, 6) : [],
    correctAnswer: q.correctAnswer,
    explanation: q.explanation,
  };
  if (q.diagram) {
    const imgUrl = q.diagram.imageUrl || '';
    const keepInlineDiagram = imgUrl.length > 0 && imgUrl.length < 48000;
    next.diagram = {
      ...q.diagram,
      imageUrl: keepInlineDiagram ? imgUrl : undefined,
      fallbackImageUrl:
        q.diagram.fallbackImageUrl && q.diagram.fallbackImageUrl.length < 2048
          ? q.diagram.fallbackImageUrl
          : undefined,
    };
  }
  return next;
}

export function getOfflineBankPacks(): CachedQuizPack[] {
  try {
    const raw = localStorage.getItem(OFFLINE_BANK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQuizToOfflineBank(config: QuizConfig, questions: Question[]): void {
  if (typeof window === 'undefined' || !questions || questions.length === 0) return;

  try {
    const existing = getOfflineBankPacks();
    const signature = `${config.class || ''}|${config.subject || ''}|${(config.topics || []).slice(0, 3).join(',')}`;
    const nextPack: CachedQuizPack = {
      id: `pack_${Date.now()}`,
      config: {
        class: config.class || 'Class 10',
        subject: config.subject || 'Science',
        topics: Array.isArray(config.topics) ? config.topics.slice(0, 8) : [],
        strength: config.strength || 'Medium',
        quantity: questions.length,
        timeLimitMinutes: config.timeLimitMinutes || 0,
        syllabusYear: config.syllabusYear || '2026-27',
      },
      questions: questions.map(compactQuestionForCache),
      savedAt: Date.now(),
    };

    const deduped = existing.filter((p) => {
      const pSig = `${p.config?.class || ''}|${p.config?.subject || ''}|${(p.config?.topics || []).slice(0, 3).join(',')}`;
      return pSig !== signature || p.questions.length !== questions.length;
    });

    const updated = [nextPack, ...deduped].slice(0, MAX_CACHED_SETS);
    localStorage.setItem(OFFLINE_BANK_KEY, JSON.stringify(updated));
  } catch {
    // If localStorage is full, prune aggressively and retry with top 8 sets
    try {
      const minimal = getOfflineBankPacks()
        .slice(0, 6)
        .map((p) => ({
          ...p,
          questions: p.questions.map((q) => ({
            question: q.question,
            options: q.options,
            correctAnswer: q.correctAnswer,
            explanation: q.explanation,
          })),
        }));
      localStorage.setItem(OFFLINE_BANK_KEY, JSON.stringify(minimal));
    } catch {
      // ignore storage failure cleanly
    }
  }
}

export function getOfflineAvailableQuestionCount(history: QuizResultRecord[] = []): number {
  const seen = new Set<string>();
  PRE_SAVED_BENCHMARK_QUIZZES.forEach((qz) => {
    qz.questions.forEach((q) => seen.add(q.question.trim().toLowerCase()));
  });
  getOfflineBankPacks().forEach((pack) => {
    pack.questions.forEach((q) => seen.add(q.question.trim().toLowerCase()));
  });
  history.forEach((rec) => {
    (rec.questions || []).forEach((q) => seen.add(q.question.trim().toLowerCase()));
  });
  return seen.size;
}

export interface OfflineFallbackResult {
  questions: Question[];
  effectiveConfig: QuizConfig;
  sourceLabel: string;
}

export function buildOfflineFallbackQuiz(
  config: QuizConfig,
  history: QuizResultRecord[] = [],
  savedQuizzes: SavedQuizRecord[] = []
): OfflineFallbackResult | null {
  // 1. Offline support for "Retry Only Incorrect" button
  if (Array.isArray(config.retryIncorrectQuestions) && config.retryIncorrectQuestions.length > 0) {
    const retryQs: Question[] = config.retryIncorrectQuestions.map((item) => {
      const opts = Array.isArray(item.options) && item.options.length > 0
        ? shuffleArray(item.options)
        : [item.correctAnswer];
      return {
        question: item.question,
        options: opts,
        correctAnswer: item.correctAnswer,
        explanation:
          item.explanation ||
          `Review the core concept carefully: the verified correct answer is "${item.correctAnswer}".`,
      };
    });

    return {
      questions: retryQs,
      effectiveConfig: {
        ...config,
        quantity: retryQs.length,
      },
      sourceLabel: 'Offline Incorrect Practice Set',
    };
  }

  const targetClass = (config.class || '').trim().toLowerCase();
  const targetSubject = (config.subject || '').trim().toLowerCase();
  const targetTopics = (config.topics || []).map((t) => t.toLowerCase());
  const requestedQty = Math.max(1, Math.min(config.quantity || 5, 25));

  type CandidatePool = {
    config: QuizConfig;
    questions: Question[];
    score: number;
  };

  const pools: CandidatePool[] = [];

  const scoreCandidate = (c: QuizConfig): number => {
    let score = 0;
    const cClass = (c.class || '').trim().toLowerCase();
    const cSub = (c.subject || '').trim().toLowerCase();
    const cTopics = (c.topics || []).map((t) => t.toLowerCase());

    if (targetClass && cClass === targetClass) score += 20;
    if (targetSubject && cSub === targetSubject) score += 30;
    else if (targetSubject && cSub.includes(targetSubject)) score += 15;

    if (targetTopics.length > 0 && cTopics.length > 0) {
      const overlap = targetTopics.filter((t) =>
        cTopics.some((ct) => ct.includes(t) || t.includes(ct))
      ).length;
      score += overlap * 25;
    }
    return score;
  };

  for (const pack of getOfflineBankPacks()) {
    if (pack.questions?.length > 0) {
      pools.push({
        config: pack.config,
        questions: pack.questions,
        score: scoreCandidate(pack.config) + 5,
      });
    }
  }

  for (const saved of savedQuizzes) {
    if (saved.questions?.length > 0) {
      pools.push({
        config: saved.config,
        questions: saved.questions,
        score: scoreCandidate(saved.config) + 3,
      });
    }
  }

  for (const rec of history) {
    if (rec.questions?.length > 0) {
      pools.push({
        config: rec.config,
        questions: rec.questions,
        score: scoreCandidate(rec.config) + 2,
      });
    }
  }

  for (const bench of PRE_SAVED_BENCHMARK_QUIZZES) {
    pools.push({
      config: bench.config,
      questions: bench.questions,
      score: scoreCandidate(bench.config),
    });
  }

  if (pools.length === 0) return null;

  pools.sort((a, b) => b.score - a.score);

  const selectedQuestions: Question[] = [];
  const seenStems = new Set<string>();
  const topScore = pools[0].score;
  const bestMatchingPool = pools[0];

  // Collect matching pools first, then broaden to cached questions if quantity needs more items
  for (const pool of pools) {
    if (selectedQuestions.length >= requestedQty) break;
    // Prefer matched subject/class pools unless we don't have enough questions yet
    if (topScore >= 30 && pool.score < 20 && selectedQuestions.length >= 3) {
      continue;
    }
    for (const q of shuffleArray(pool.questions)) {
      if (selectedQuestions.length >= requestedQty) break;
      const stemKey = q.question.trim().toLowerCase();
      if (!seenStems.has(stemKey)) {
        seenStems.add(stemKey);
        selectedQuestions.push(q);
      }
    }
  }

  if (selectedQuestions.length === 0) return null;

  const fallbackConfig: QuizConfig = {
    ...config,
    class: config.class || bestMatchingPool.config.class || 'Class 10',
    subject: config.subject || bestMatchingPool.config.subject || 'Science',
    topics:
      config.topics && config.topics.length > 0
        ? config.topics
        : bestMatchingPool.config.topics,
    quantity: selectedQuestions.length,
  };

  return {
    questions: selectedQuestions,
    effectiveConfig: fallbackConfig,
    sourceLabel: topScore >= 20 ? 'Cached Subject Assessment' : 'Offline Benchmark Set',
  };
}
