import React, { useState, useEffect } from 'react';
import {
  SavedQuizRecord,
  QuizConfig,
  Question,
  UserProfile
} from '../types';
import {
  subscribeToUserSavedQuizzes,
  getCachedSavedQuizzes,
  deleteSavedQuiz,
  saveQuizToCloudBank,
  MAX_CLOUD_QUIZZES_LIMIT
} from '../services/firebase';
import { PRE_SAVED_BENCHMARK_QUIZZES } from '../data/presavedQuizzes';
import { ShareReminderModal } from './ShareReminderModal';
import { CopyErrorButton } from './CopyErrorButton';
import { ModalPortal } from './ModalPortal';
import {
  Database,
  Play,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Plus,
  Eye,
  X,
  Search,
  ArrowLeft,
  BookmarkCheck,
  FolderOpen,
  Bell
} from 'lucide-react';

interface SavedQuizzesViewProps {
  user: UserProfile | null;
  onPlayQuiz: (config: QuizConfig, questions: Question[]) => void;
  onNewQuiz: () => void;
  onShareQuiz?: (config: QuizConfig, questions: Question[]) => void;
  onBackHome?: () => void;
  backLabel?: string;
}

export const SavedQuizzesView: React.FC<SavedQuizzesViewProps> = ({
  user,
  onPlayQuiz,
  onNewQuiz,
  onBackHome,
  backLabel,
}) => {
  const initialCached = React.useMemo(
    () => (user?.uid ? getCachedSavedQuizzes(user.uid) : []),
    [user?.uid]
  );
  const [cloudQuizzes, setCloudQuizzes] = useState<SavedQuizRecord[]>(initialCached);
  const [preSavedQuizzes, setPreSavedQuizzes] = useState<Omit<SavedQuizRecord, 'userId'>[]>(() => {
    try {
      const isCleared = localStorage.getItem('uquiz_presaved_cleared');
      if (isCleared === 'true') return [];
    } catch {}
    return PRE_SAVED_BENCHMARK_QUIZZES;
  });

  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(user?.uid) && initialCached.length === 0);
  const [filterType, setFilterType] = useState<'all' | 'custom' | 'presaved'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [inspectingQuiz, setInspectingQuiz] = useState<SavedQuizRecord | Omit<SavedQuizRecord, 'userId'> | null>(null);
  const [reminderQuiz, setReminderQuiz] = useState<SavedQuizRecord | Omit<SavedQuizRecord, 'userId'> | null>(null);

  useEffect(() => {
    if (!user?.uid) {
      setCloudQuizzes([]);
      setIsLoading(false);
      return;
    }

    const cached = getCachedSavedQuizzes(user.uid);
    if (cached.length > 0) {
      setCloudQuizzes(cached);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }
    setError(null);

    const unsubscribe = subscribeToUserSavedQuizzes(user.uid, (list) => {
      setCloudQuizzes(list);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user?.uid]);

  const handleDeleteCloudQuiz = async (quizId: string, title: string) => {
    if (!user?.uid) return;
    if (!window.confirm(`Delete "${title}" from your Cloud Vault?`)) {
      return;
    }

    try {
      setError(null);
      await deleteSavedQuiz(user.uid, quizId);
      setCloudQuizzes(prev => prev.filter(q => q.id !== quizId));
      setSuccessMsg(`Deleted "${title}" from Cloud Vault.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch {
      setError('Failed to delete saved quiz.');
    }
  };

  const handleDeletePreSavedQuiz = (quizId: string, title: string) => {
    if (!window.confirm(`Remove template "${title}" from your library view?`)) {
      return;
    }
    setPreSavedQuizzes(prev => prev.filter(q => q.id !== quizId));
    setSuccessMsg(`Removed template "${title}".`);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleClearAllPreSaved = () => {
    if (window.confirm('Remove all pre-saved benchmark templates from this view?')) {
      setPreSavedQuizzes([]);
      try {
        localStorage.setItem('uquiz_presaved_cleared', 'true');
      } catch {}
      setSuccessMsg('Benchmark templates removed.');
      setTimeout(() => setSuccessMsg(null), 3000);
    }
  };

  const handleRestorePreSaved = () => {
    setPreSavedQuizzes(PRE_SAVED_BENCHMARK_QUIZZES);
    try {
      localStorage.removeItem('uquiz_presaved_cleared');
    } catch {}
    setSuccessMsg('Restored benchmark templates.');
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleSaveToMyCloudVault = async (item: Omit<SavedQuizRecord, 'userId'>) => {
    if (!user?.uid) {
      setError('Please sign in to save quizzes to your Cloud Vault.');
      return;
    }

    if (cloudQuizzes.length >= MAX_CLOUD_QUIZZES_LIMIT) {
      setError(`Cloud Vault limit reached (${MAX_CLOUD_QUIZZES_LIMIT}/${MAX_CLOUD_QUIZZES_LIMIT}). Delete an existing quiz to free a slot.`);
      return;
    }

    try {
      setError(null);
      const saved = await saveQuizToCloudBank(
        user.uid,
        item.title,
        item.config,
        item.questions,
        item.description,
        true
      );
      setCloudQuizzes(prev => [saved, ...prev]);
      setSuccessMsg(`Saved "${item.title}" to Cloud Vault (${cloudQuizzes.length + 1}/${MAX_CLOUD_QUIZZES_LIMIT} used).`);
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err: any) {
      setError(err.message || 'Failed to save quiz to cloud.');
    }
  };

  const usedSlots = cloudQuizzes.length;
  const remainingSlots = Math.max(0, MAX_CLOUD_QUIZZES_LIMIT - usedSlots);
  const quotaPercentage = Math.round((usedSlots / MAX_CLOUD_QUIZZES_LIMIT) * 100);

  let displayList: (SavedQuizRecord | (Omit<SavedQuizRecord, 'userId'> & { isPreSavedOnly?: boolean }))[] = [];
  if (filterType === 'all') {
    displayList = [
      ...cloudQuizzes,
      ...preSavedQuizzes.map(p => ({ ...p, isPreSavedOnly: true }))
    ];
  } else if (filterType === 'custom') {
    displayList = cloudQuizzes;
  } else if (filterType === 'presaved') {
    displayList = preSavedQuizzes.map(p => ({ ...p, isPreSavedOnly: true }));
  }

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    displayList = displayList.filter(item =>
      item.title.toLowerCase().includes(q) ||
      item.config.subject.toLowerCase().includes(q) ||
      item.config.class.toLowerCase().includes(q) ||
      item.config.topics.some(t => t.toLowerCase().includes(q))
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

      {/* Header & Quota */}
      <div className="p-6 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{backLabel || 'Back to Dashboard'}</span>
              </button>
            )}
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-semibold">
              <Database className="w-3.5 h-3.5" />
              <span>Cloud Assessment Bank</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
              Cloud Quiz Vault
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Store up to {MAX_CLOUD_QUIZZES_LIMIT} custom or benchmark NCERT assessments in your cloud vault to retake offline or share with classmates.
            </p>
          </div>

          <button
            type="button"
            onClick={onNewQuiz}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer shrink-0 w-fit"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Quiz</span>
          </button>
        </div>

        {/* Quota Bar */}
        <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs flex-wrap gap-2 tabular-nums">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Vault Quota</span>
              <span className="text-slate-300 dark:text-slate-700">&middot;</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {usedSlots} / {MAX_CLOUD_QUIZZES_LIMIT} used
              </span>
              <span className="text-slate-500 font-mono">
                ({remainingSlots} free)
              </span>
            </div>
            <span className={`font-mono font-semibold ${
              usedSlots >= MAX_CLOUD_QUIZZES_LIMIT - 1
                ? 'text-rose-600 dark:text-rose-400'
                : usedSlots >= Math.ceil(MAX_CLOUD_QUIZZES_LIMIT * 0.7)
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
            }`}>
              {quotaPercentage}% capacity
            </span>
          </div>

          <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                usedSlots >= MAX_CLOUD_QUIZZES_LIMIT - 1
                  ? 'bg-rose-500'
                  : usedSlots >= Math.ceil(MAX_CLOUD_QUIZZES_LIMIT * 0.7)
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(usedSlots > 0 ? 4 : 0, quotaPercentage))}%` }}
            />
          </div>

          {usedSlots >= MAX_CLOUD_QUIZZES_LIMIT && (
            <div className="text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1.5 pt-0.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Vault is full ({MAX_CLOUD_QUIZZES_LIMIT}/{MAX_CLOUD_QUIZZES_LIMIT}). Delete a quiz below to save a new one.</span>
            </div>
          )}
        </div>
      </div>

      {/* Feedback Banners */}
      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
          <CopyErrorButton compact errorText={error} />
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 flex items-center gap-2.5 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto w-fit max-w-full">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              filterType === 'all'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All ({cloudQuizzes.length + preSavedQuizzes.length})
          </button>

          <button
            type="button"
            onClick={() => setFilterType('custom')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums ${
              filterType === 'custom'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Vault ({cloudQuizzes.length}/{MAX_CLOUD_QUIZZES_LIMIT})</span>
          </button>

          <button
            type="button"
            onClick={() => setFilterType('presaved')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums ${
              filterType === 'presaved'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookmarkCheck className="w-3.5 h-3.5" />
            <span>Benchmarks ({preSavedQuizzes.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved quizzes..."
              className="w-full pl-8 pr-3 py-2 bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          {preSavedQuizzes.length > 0 ? (
            <button
              type="button"
              onClick={handleClearAllPreSaved}
              className="p-2 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0 cursor-pointer"
              title="Remove benchmark templates"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRestorePreSaved}
              className="px-3 py-2 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium transition-colors shrink-0 cursor-pointer whitespace-nowrap"
            >
              Restore Templates
            </button>
          )}
        </div>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="py-14 text-center space-y-3">
          <div className="w-7 h-7 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">Loading Cloud Vault...</p>
        </div>
      ) : displayList.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-[#0D1117] rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
          <FolderOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">No Quizzes Found</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              {searchQuery
                ? 'No quizzes match your search filter.'
                : `You have ${remainingSlots} free slot${remainingSlots === 1 ? '' : 's'} out of ${MAX_CLOUD_QUIZZES_LIMIT}. Build a quiz to store it here.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onNewQuiz}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Quiz</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayList.map((quiz) => {
            const isPreSavedItem = 'isPreSavedOnly' in quiz && quiz.isPreSavedOnly;

            return (
              <div
                key={quiz.id}
                className="p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-slate-600 dark:text-slate-300 truncate">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">{quiz.config.class}</span>
                      {' '}&middot;{' '}
                      {quiz.config.subject}
                    </span>
                    <span className={isPreSavedItem ? 'text-slate-500 shrink-0' : 'text-emerald-600 dark:text-emerald-400 font-semibold shrink-0'}>
                      {isPreSavedItem ? 'Template' : 'Saved'}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                      {quiz.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {quiz.description || quiz.config.topics.join(', ')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>{quiz.questions.length} Qs</span>
                    <span>&middot;</span>
                    <span>{quiz.config.strength}</span>
                    <span>&middot;</span>
                    <span>{quiz.config.timeLimitMinutes ? `${quiz.config.timeLimitMinutes}m` : 'Untimed'}</span>
                    {quiz.config.syllabusYear && (
                      <>
                        <span>&middot;</span>
                        <span>{quiz.config.syllabusYear}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onPlayQuiz(quiz.config, quiz.questions)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReminderQuiz(quiz)}
                    className="p-2 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                    title="Send study reminder"
                  >
                    <Bell className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setInspectingQuiz(quiz)}
                    className="p-2 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                    title="Preview questions"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>

                  {isPreSavedItem && (
                    <button
                      type="button"
                      onClick={() => handleSaveToMyCloudVault(quiz)}
                      className="p-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 transition-colors cursor-pointer"
                      title={`Save to Cloud Vault (${MAX_CLOUD_QUIZZES_LIMIT} limit)`}
                    >
                      <Database className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      isPreSavedItem
                        ? handleDeletePreSavedQuiz(quiz.id, quiz.title)
                        : handleDeleteCloudQuiz(quiz.id, quiz.title)
                    }
                    className="p-2 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-rose-500/10 border border-slate-200 dark:border-slate-800 hover:border-rose-500/30 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                    title="Delete quiz"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {reminderQuiz && (
        <ShareReminderModal
          quizTitle={reminderQuiz.title}
          config={reminderQuiz.config}
          quizId={reminderQuiz.id}
          onClose={() => setReminderQuiz(null)}
        />
      )}

      {inspectingQuiz && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-slate-950/85 backdrop-blur-sm" onClick={() => setInspectingQuiz(null)}>
            <div className="relative w-full max-w-2xl max-h-[88dvh] bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-xl flex flex-col space-y-4 overflow-hidden" onClick={(e) => e.stopPropagation()}>

              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white font-display">
                    {inspectingQuiz.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {inspectingQuiz.config.class} &middot; {inspectingQuiz.config.subject} &middot; {inspectingQuiz.questions.length} questions
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectingQuiz(null)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#111722] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {inspectingQuiz.questions.map((q, idx) => (
                  <div key={idx} className="p-4 rounded-lg bg-slate-50 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                    <div className="font-semibold text-slate-900 dark:text-white text-sm">
                      Q{idx + 1}. {q.question}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => {
                        const isCorrect = opt.trim() === q.correctAnswer.trim();
                        return (
                          <div
                            key={oIdx}
                            className={`p-2.5 rounded-lg border text-xs ${
                              isCorrect
                                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-300 font-semibold'
                                : 'bg-white dark:bg-[#0D1117] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {opt}
                          </div>
                        );
                      })}
                    </div>
                    {q.explanation && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 bg-white dark:bg-[#0D1117] p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">Solution: </span>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setInspectingQuiz(null)}
                  className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const conf = inspectingQuiz.config;
                    const qList = inspectingQuiz.questions;
                    setInspectingQuiz(null);
                    onPlayQuiz(conf, qList);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Launch Quiz</span>
                </button>
              </div>

            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
