import React from 'react';
import { WifiOff, Database, CheckCircle2 } from 'lucide-react';

interface OfflineIndicatorProps {
  isOnline: boolean;
  cachedQuestionCount?: number;
  onStartOfflinePractice?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  isOnline,
  cachedQuestionCount = 0,
  onStartOfflinePractice,
}) => {
  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full bg-amber-50 dark:bg-[#111722] border-b border-amber-200 dark:border-amber-500/40 px-3 sm:px-6 py-2.5 anim-slide-down"
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-6 h-6 rounded-md bg-amber-100 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 flex items-center justify-center shrink-0">
            <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="min-w-0">
            <p className="text-amber-800 dark:text-amber-300 font-semibold leading-tight">
              Offline Mode Active &middot; Core Quizzing Available
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
              {cachedQuestionCount > 0
                ? `${cachedQuestionCount} cached NCERT questions, Vault quizzes, Curriculum, and History work offline.`
                : 'Cached NCERT sets, Vault quizzes, Curriculum, and History remain playable offline.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden md:inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-3 h-3" />
            Assets Cached
          </span>
          {onStartOfflinePractice && (
            <button
              type="button"
              onClick={onStartOfflinePractice}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] transition-colors cursor-pointer"
            >
              <Database className="w-3 h-3" />
              <span>Practice Offline</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
