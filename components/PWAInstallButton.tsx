import React, { useState } from 'react';
import { Download, Share, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSPrompt, setShowIOSPrompt] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={isInstallable ? () => void install() : () => setShowIOSPrompt(true)}
        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#0D1117] dark:hover:bg-[#111722] border border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        title="Install U Quiz for offline practice"
        aria-label="Install U Quiz app"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">Install App</span>
      </button>

      {showIOSPrompt && (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/75 p-4 anim-modal-backdrop"
          onClick={() => setShowIOSPrompt(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-5 shadow-2xl space-y-4 anim-modal-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-500 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4 text-slate-950" />
                </div>
                <div>
                  <h3 id="ios-install-title" className="text-sm font-bold text-slate-900 dark:text-white">
                    Install U Quiz on iOS
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Keep offline quizzes available anytime
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSPrompt(false)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#111722] dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              <li className="flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Tap the <Share className="w-3.5 h-3.5 inline text-emerald-600 dark:text-emerald-400 mx-0.5" /> Share button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                  2
                </span>
                <span>Scroll down and choose &quot;Add to Home Screen&quot;.</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                  3
                </span>
                <span>Tap &quot;Add&quot; to launch U Quiz in standalone mode.</span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSPrompt(false)}
              className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
