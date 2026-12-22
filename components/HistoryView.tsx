import React, { useState, useEffect, useMemo } from 'react';
import { QuizResultRecord, UserProfile } from '../types';
import {
  subscribeToUserQuizHistory,
  fetchUserQuizHistoryPage,
  getCachedUserHistory
} from '../services/firebase';
import {
  History,
  Trash2,
  RotateCcw,
  Eye,
  ArrowRight,
  ArrowLeft,
  PlusCircle,
  Cloud,
  HardDrive,
  Loader2,
  LogIn,
  ChevronDown
} from 'lucide-react';

interface HistoryViewProps {
  history: QuizResultRecord[];
  user: UserProfile | null;
  onReviewRecord: (record: QuizResultRecord) => void;
  onRetakeRecord: (record: QuizResultRecord) => void;
  onClearHistory: () => void;
  onNewQuiz: () => void;
  onSignIn: () => void;
  onBackHome?: () => void;
  backLabel?: string;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  user,
  onReviewRecord,
  onRetakeRecord,
  onClearHistory,
  onNewQuiz,
  onSignIn,
  onBackHome,
  backLabel,
}) => {
  const [tab, setTab] = useState<'all' | 'cloud' | 'local'>('all');
  const [cloudHistory, setCloudHistory] = useState<QuizResultRecord[]>(() =>
    user?.uid ? getCachedUserHistory(user.uid) : []
  );
  const [extraCloudPages, setExtraCloudPages] = useState<QuizResultRecord[]>([]);
  const [loadingCloud, setLoadingCloud] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [lastDocCursor, setLastDocCursor] = useState<any>(null);
  const [hasMoreCloud, setHasMoreCloud] = useState<boolean>(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  // Real-time first page (10 records) subscription + cursor metadata for Load More
  useEffect(() => {
    if (!user?.uid) {
      setCloudHistory([]);
      setExtraCloudPages([]);
      setLastDocCursor(null);
      setHasMoreCloud(false);
      setLoadingCloud(false);
      return;
    }

    const cached = getCachedUserHistory(user.uid);
    if (cached.length > 0) {
      setCloudHistory(cached);
      setLoadingCloud(false);
    } else {
      setLoadingCloud(true);
    }

    setExtraCloudPages([]);
    setLoadMoreError(null);

    const unsubscribe = subscribeToUserQuizHistory(
      user.uid,
      (data, meta) => {
        setCloudHistory(data);
        setLoadingCloud(false);
        // Only overwrite pagination cursor while user has not loaded extra pages yet
        setLastDocCursor((prevCursor: any) => (prevCursor ? prevCursor : meta?.lastDoc || null));
        setHasMoreCloud((prevHasMore) => (prevHasMore ? prevHasMore : Boolean(meta?.hasMore)));
      },
      10
    );

    return () => unsubscribe();
  }, [user?.uid]);

  const handleLoadMore = async () => {
    if (!user?.uid || !lastDocCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const page = await fetchUserQuizHistoryPage(user.uid, 10, lastDocCursor);
      setExtraCloudPages((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const merged = [...prev];
        for (const item of page.items) {
          if (!seen.has(item.id)) {
            merged.push(item);
          }
        }
        return merged;
      });
      setLastDocCursor(page.lastDoc);
      setHasMoreCloud(page.hasMore);
    } catch (err: any) {
      setLoadMoreError(err?.message || 'Unable to load older records.');
    } finally {
      setLoadingMore(false);
    }
  };

  // Deduplicated combined cloud list (first live page + fetched cursor pages)
  const mergedCloudHistory = useMemo(() => {
    const map = new Map<string, QuizResultRecord>();
    cloudHistory.forEach((item) => map.set(item.id, item));
    extraCloudPages.forEach((item) => {
      if (!map.has(item.id)) map.set(item.id, item);
    });
    return Array.from(map.values());
  }, [cloudHistory, extraCloudPages]);

  const displayRecords = useMemo(() => {
    let list: QuizResultRecord[] = [];
    if (tab === 'local') list = history;
    else if (tab === 'cloud') list = mergedCloudHistory;
    else {
      const map = new Map<string, QuizResultRecord>();
      mergedCloudHistory.forEach((item) => map.set(item.id, item));
      history.forEach((item) => {
        if (!map.has(item.id)) map.set(item.id, item);
      });
      list = Array.from(map.values());
    }

    return list.sort((a, b) => {
      const timeA = a.timestamp || new Date(a.date).getTime();
      const timeB = b.timestamp || new Date(b.date).getTime();
      return timeB - timeA;
    });
  }, [tab, history, mergedCloudHistory]);

  const totalQuizzes = displayRecords.length;
  const totalScore = displayRecords.reduce((acc, curr) => acc + curr.score, 0);
  const totalItems = displayRecords.reduce((acc, curr) => acc + curr.total, 0);
  const avgAccuracy = totalItems > 0 ? Math.round((totalScore / totalItems) * 100) : 0;
  const highestAccuracy = displayRecords.length > 0
    ? Math.max(...displayRecords.map(h => (h.total > 0 ? Math.round((h.score / h.total) * 100) : 0)))
    : 0;

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m > 0 ? `${m}m ` : ''}${s}s`;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="space-y-1.5">
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 mb-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{backLabel || 'Back to Dashboard'}</span>
            </button>
          )}
          <div className="flex items-center gap-2 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 uppercase tracking-wider font-semibold">
            <History className="w-3.5 h-3.5" />
            <span>Progress &amp; Analytics</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display text-slate-900 dark:text-white tracking-tight">
            Assessment History
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Review past NCERT quizzes, inspect rationales, and load older cloud records on demand.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-600 dark:text-emerald-400 px-2.5 py-1.5">
              <Cloud className="w-3.5 h-3.5" />
              <span>Cloud Synced</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Sign in to Sync</span>
            </button>
          )}

          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 text-slate-600 dark:text-slate-400 text-xs font-medium border border-slate-200 dark:border-slate-800 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Local</span>
            </button>
          )}

          <button
            type="button"
            onClick={onNewQuiz}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>New Quiz</span>
          </button>
        </div>
      </div>

      {/* Cloud vs Local Tabs */}
      {user && (
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 w-fit">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
              tab === 'all'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All ({displayRecords.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('cloud')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer tabular-nums ${
              tab === 'cloud'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>Cloud ({mergedCloudHistory.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('local')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer tabular-nums ${
              tab === 'local'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>Device ({history.length})</span>
          </button>
        </div>
      )}

      {/* Flat Summary Stats */}
      {displayRecords.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117]">
            <span className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">Loaded Quizzes</span>
            <p className="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{totalQuizzes}</p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117]">
            <span className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">Avg Accuracy</span>
            <p className="text-2xl font-bold font-display text-emerald-600 dark:text-emerald-400 mt-1">{avgAccuracy}%</p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117]">
            <span className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">Best Score</span>
            <p className="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{highestAccuracy}%</p>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117]">
            <span className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">Questions</span>
            <p className="text-2xl font-bold font-display text-slate-900 dark:text-white mt-1">{totalItems}</p>
          </div>
        </div>
      )}

      {/* Records List */}
      <div className="space-y-3">
        {loadingCloud ? (
          <div className="text-center py-12 text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400" />
            <span className="text-xs font-mono">Loading cloud records...</span>
          </div>
        ) : displayRecords.length === 0 ? (
          <div className="text-center py-16 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-8 space-y-4">
            <div className="w-11 h-11 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-500 mx-auto">
              <History className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">No Assessment Records Yet</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
                Complete your first NCERT quiz to track progress, review explanations, and retake missed questions.
              </p>
            </div>
            <button
              type="button"
              onClick={onNewQuiz}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              <span>Start a Quiz</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          displayRecords.map((record) => {
            const acc = record.total > 0 ? Math.round((record.score / record.total) * 100) : 0;
            return (
              <div
                key={record.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] hover:border-slate-300 dark:hover:border-slate-700 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {record.config.class}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">&middot;</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {record.config.subject}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">&middot;</span>
                    <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {new Date(record.date).toLocaleDateString()} at {new Date(record.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {record.config.syllabusYear && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700">&middot;</span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">{record.config.syllabusYear}</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1">
                    {record.config.topics.join(', ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 sm:gap-5 shrink-0">
                  <div className="text-left sm:text-right tabular-nums">
                    <div className="text-sm sm:text-base font-bold font-mono text-slate-900 dark:text-white">
                      {record.score}/{record.total}{' '}
                      <span className="text-emerald-600 dark:text-emerald-400">({acc}%)</span>
                    </div>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {formatTime(record.timeSpentSeconds)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onReviewRecord(record)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Review</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRetakeRecord(record)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Retake</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Load More Control */}
      {user && tab !== 'local' && hasMoreCloud && (
        <div className="flex flex-col items-center gap-2 pt-2">
          {loadMoreError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{loadMoreError}</p>
          )}
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {loadingMore ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
                <span>Loading older records...</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Load More Records</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
