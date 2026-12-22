import React from 'react';
import { WifiOff } from 'lucide-react';

interface OfflineIndicatorProps {
  isOnline: boolean;
  cachedQuestionCount?: number;
  onStartOfflinePractice?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  isOnline,
  onStartOfflinePractice,
}) => {
  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full bg-amber-50 dark:bg-[#111722] border-b border-amber-200 dark:border-amber-500/40 px-3 sm:px-6 py-2 anim-slide-down"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="text-amber-800 dark:text-amber-300 font-semibold">
            You are offline
          </span>
        </div>

        {onStartOfflinePractice && (
          <button
            type="button"
            onClick={onStartOfflinePractice}
            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] transition-colors cursor-pointer"
          >
            Practice Offline
          </button>
        )}
      </div>
    </div>
  );
};
