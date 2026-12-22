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
    const retryCount = config.retryIncorrectQuestions!.length;
    stages = [
      `Reviewing ${retryCount} previously missed question${retryCount === 1 ? '' : 's'} & error patterns...`,
      'Isolating exact concepts behind incorrect responses...',
      `Drafting ${retryCount} targeted practice question${retryCount === 1 ? '' : 's'}...`,
      `Calibrating ${config.strength || 'Medium'} difficulty & conceptual checks...`,
      'Finalizing focused rationales & verification...',
    ];
  } else if (isCustomNotes) {
    stages = [
      'Scanning handwritten notes and layout regions...',
      'Recognizing handwriting, equations, and math notation...',
      `Building ${config.quantity} custom assessment items from your notes...`,
      `Calibrating ${config.strength} difficulty & rationale alignment...`,
      'Finalizing step-by-step solutions & verification...',
    ];
  } else if (isCustomPDF) {
    stages = [
      'Parsing PDF document structure & semantic hierarchy...',
      'Extracting core definitions, formulas, and textbook sections...',
      `Generating ${config.quantity} items from document text...`,
      `Calibrating ${config.strength} difficulty & rationale checks...`,
      'Finalizing questions and response schema...',
    ];
  } else if (isCustomWeb) {
    stages = [
      `Analyzing webpage contents from ${(config.sourceTitle || 'Web Source').slice(0, 32)}...`,
      'Extracting academic definitions, concepts, and factual details...',
      `Formulating ${config.quantity} syllabus-aligned assessment items...`,
      `Calibrating ${config.strength} cognitive demand...`,
      'Finalizing step-by-step pedagogical rationales...',
    ];
  } else if (isCustomText) {
    stages = [
      'Parsing custom study text & topic outlines...',
      'Synthesizing key definitions, relationships, and problem statements...',
      `Drafting ${config.quantity} questions from custom content...`,
      `Calibrating ${config.strength} cognitive level...`,
      'Finalizing verification & formatting...',
    ];
  } else {
    stages = [
      'Connecting to NCERT Unified Knowledge Matrix...',
      `Scanning ${config.class || 'NCERT'} · ${config.subject || 'Curriculum'} Syllabus...`,
      `Synthesizing ${config.quantity || 10} items for ${(config.topics || []).slice(0, 2).join(', ')}${(config.topics || []).length > 2 ? ` +${(config.topics || []).length - 2} more` : ''}...`,
      `Calibrating ${config.strength || 'Medium'} Cognitive Demand & Rationales...`,
      'Finalizing Mathematical Formulas & Response Verification...',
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
                    ? 'Generating Targeted Retry Quiz'
                    : isCustomNotes
                      ? 'Scanning Notes & Drafting Quiz'
                      : isCustomPDF
                        ? 'Analyzing Document & Building Quiz'
                        : isCustomWeb
                          ? 'Building Webpage Quiz'
                          : 'Preparing NCERT Assessment'}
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

              {(isCustomSource || config.customInstructions) && (
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 pt-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                  {isCustomSource && (
                    <span className="inline-flex items-center gap-1 max-w-full truncate">
                      {isCustomNotes ? <FileText className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" /> : isCustomWeb ? <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" /> : <BookOpen className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                      <span className="truncate">Source: {config.sourceTitle || (config.sourceType || 'custom').toUpperCase()}</span>
                    </span>
                  )}
                  {isCustomSource && config.customInstructions && <span>&middot;</span>}
                  {config.customInstructions && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="w-3 h-3 shrink-0" />
                      <span>Custom Guidance Active</span>
                    </span>
                  )}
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

          <div className="mt-4 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111722] text-xs font-mono text-slate-600 dark:text-slate-400 flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate">
              {elapsedSeconds > 14
                ? 'Preparing detailed conceptual options and formulas. Play Grid Shift below while waiting.'
                : 'Play Grid Shift below while your assessment is being prepared.'}
            </span>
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
            <span>Cancel Generation</span>
          </button>
        </div>

      </div>
    </div>
  );
};
