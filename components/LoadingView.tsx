import React, { useState, useEffect } from 'react';
import { QuizConfig } from '../types';
import {
  FileText,
  Atom,
  CheckCircle2,
  XCircle,
  Clock,
  Globe,
  ShieldCheck,
  BookOpen
} from 'lucide-react';
import { InfiniteGridGame } from './InfiniteGridGame';

interface LoadingViewProps {
  config: QuizConfig;
  onCancel: () => void;
}

export const LoadingView: React.FC<LoadingViewProps> = ({ config, onCancel }) => {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const isRetryIncorrect = Array.isArray(config.retryIncorrectQuestions) && config.retryIncorrectQuestions.length > 0;
  const isCustomNotes = config.sourceType === 'notes';
  const isCustomPDF = config.sourceType === 'pdf';
  const isCustomWeb = config.sourceType === 'webpage';
  const isCustomText = config.sourceType === 'text';
  const isCustomSource = isCustomNotes || isCustomPDF || isCustomWeb || isCustomText;

  let stages: string[] = [];
  if (isRetryIncorrect) {
    stages = [
      'Reviewing missed questions...',
      'Drafting practice questions...',
      'Finalizing answers...',
    ];
  } else if (isCustomNotes) {
    stages = [
      'Reading notes...',
      'Writing questions...',
      'Finalizing answers...',
    ];
  } else if (isCustomPDF) {
    stages = [
      'Reading PDF...',
      'Writing questions...',
      'Finalizing answers...',
    ];
  } else if (isCustomWeb) {
    stages = [
      'Reading webpage...',
      'Writing questions...',
      'Finalizing answers...',
    ];
  } else if (isCustomText) {
    stages = [
      'Reading text...',
      'Writing questions...',
      'Finalizing answers...',
    ];
  } else {
    stages = [
      `Loading ${config.class || 'NCERT'} chapters...`,
      'Writing questions...',
      'Finalizing answers...',
    ];
  }

  const [stage, setStage] = useState(0);

  useEffect(() => {
    const stageTimer = setInterval(() => {
      setStage(s => (s < stages.length - 1 ? s + 1 : s));
    }, 2800);

    const timer = setInterval(() => {
      setElapsedSeconds(s => s + 1);
    }, 1000);

    return () => {
      clearInterval(stageTimer);
      clearInterval(timer);
    };
  }, [stages.length]);

  const formatElapsed = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#07090E] flex items-start justify-center px-4 py-8 sm:py-10">
      <div className="w-full max-w-2xl space-y-5">

        {/* Top Progress Header */}
        <div className="bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row items-center gap-5">
            {/* Spinner Ring */}
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 shrink-0 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-t-emerald-500 border-r-transparent border-b-slate-200 dark:border-b-slate-700 border-l-transparent animate-spin" />
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center">
                <Atom className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>

            {/* Status Information */}
            <div className="text-center sm:text-left flex-1 min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <h2 className="text-lg sm:text-xl font-bold font-display text-slate-900 dark:text-white leading-tight">
                  {isRetryIncorrect
                    ? 'Preparing Retry Quiz'
                    : isCustomSource
                      ? 'Building Custom Quiz'
                      : 'Preparing Quiz'}
                </h2>
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400 font-mono text-xs font-semibold tabular-nums shrink-0">
                  <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{formatElapsed(elapsedSeconds)}</span>
                </span>
              </div>

              <div className="h-9 sm:h-5 flex items-center justify-center sm:justify-start overflow-hidden">
                <p key={stage} className="anim-slide-down text-xs font-mono text-emerald-700 dark:text-emerald-400 font-medium line-clamp-2 sm:truncate w-full">
                  {stages[stage]}
                </p>
              </div>

              {isCustomSource && (
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1 max-w-full truncate">
                    {isCustomNotes ? <FileText className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" /> : isCustomWeb ? <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" /> : <BookOpen className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                    <span className="truncate">{config.sourceTitle || (config.sourceType || 'custom').toUpperCase()}</span>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Progress Checkpoints */}
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
            {stages.map((stgText, idx) => {
              const isDone = idx < stage;
              const isCurrent = idx === stage;
              return (
                <div
                  key={idx}
                  className={`flex items-center gap-2.5 text-xs h-5 transition-colors ${
                    isDone
                      ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                      : isCurrent
                        ? 'text-slate-900 dark:text-white font-semibold'
                        : 'text-slate-400 dark:text-slate-600'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : isCurrent ? (
                    <div className="w-3.5 h-3.5 rounded-full border-2 border-emerald-600 dark:border-emerald-400 border-t-transparent animate-spin shrink-0" />
                  ) : (
                    <div className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-700 shrink-0" />
                  )}
                  <span className="truncate">{stgText}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111722] text-xs font-mono text-slate-600 dark:text-slate-400 flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate">Play below while you wait.</span>
          </div>
        </div>

        {/* Endless Arcade Game */}
        <InfiniteGridGame />

        {/* Cancel Generation */}
        <div className="text-center">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 font-mono transition-colors cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>Cancel</span>
          </button>
        </div>

      </div>
    </div>
  );
};
