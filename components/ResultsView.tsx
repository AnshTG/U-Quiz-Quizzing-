import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { QuizConfig, Question, AppState, UserProfile, SavedQuizRecord, QuizResultRecord, MaintenanceConfig } from '../types';
import { MathText } from './MathText';
import { ScorecardExportModal } from './ScorecardExportModal';
import { RationaleExportModal } from './RationaleExportModal';
import { ShareQuizModal } from './ShareQuizModal';
import { SaveQuizModal } from './SaveQuizModal';
import { ShareReminderModal } from './ShareReminderModal';
import { PerformanceTrendChart } from './PerformanceTrendChart';
import { 
  Trophy, 
  Award, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Clock, 
  RotateCcw, 
  Sparkles, 
  ArrowRight, 
  BookOpen, 
  Printer, 
  Share2, 
  Filter, 
  Flame, 
  Image, 
  Globe, 
  CloudCheck, 
  Cloud, 
  Database, 
  Bookmark, 
  ArrowLeft,
  Bell,
  Play,
  FastForward
} from 'lucide-react';

interface ResultsViewProps {
  config: QuizConfig;
  questions: Question[];
  userAnswers: (string | null)[];
  timeSpentSeconds: number;
  user: UserProfile | null;
  history?: QuizResultRecord[];
  maintenanceConfig?: MaintenanceConfig;
  onRetakeSame: () => void;
  onRetakeMissed: (missedQuestions: Question[]) => void;
  onNewQuiz: () => void;
  onNavigateCurriculum: () => void;
  onNavigateLeaderboard?: () => void;
  onSignIn?: () => void;
  onBackHome?: () => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  config,
  questions,
  userAnswers,
  timeSpentSeconds,
  user,
  history,
  maintenanceConfig,
  onRetakeSame,
  onRetakeMissed,
  onNewQuiz,
  onNavigateCurriculum,
  onNavigateLeaderboard,
  onSignIn,
  onBackHome,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'incorrect' | 'correct'>('all');
  const [copied, setCopied] = useState(false);
  const [isExportImageModalOpen, setIsExportImageModalOpen] = useState(false);
  const [isRationaleExportModalOpen, setIsRationaleExportModalOpen] = useState(false);
  const [selectedRationaleIndex, setSelectedRationaleIndex] = useState(0);
  const [isShareQuizModalOpen, setIsShareQuizModalOpen] = useState(false);
  const [isSaveQuizModalOpen, setIsSaveQuizModalOpen] = useState(false);
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [savedSuccessMessage, setSavedSuccessMessage] = useState<string | null>(null);

  const handleOpenRationaleExport = (index: number = 0) => {
    setSelectedRationaleIndex(index);
    setIsRationaleExportModalOpen(true);
  };

  // Compute results
  let correctCount = 0;
  const missedQuestionsList: Question[] = [];

  questions.forEach((q, idx) => {
    const userAns = userAnswers[idx];
    const isCorrect = userAns && userAns.trim() === q.correctAnswer.trim();
    if (isCorrect) {
      correctCount++;
    } else {
      missedQuestionsList.push(q);
    }
  });

  const percentage = Math.round((correctCount / questions.length) * 100);
  const avgTimePerQ = Math.round(timeSpentSeconds / questions.length);

  // Check if score reveal animation is enabled or reduced motion is preferred
  const isReducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isAnimationDisabled = isReducedMotion || Boolean(maintenanceConfig?.features?.score_reveal_animation?.isUnderMaintenance);

  // Animated counters for score reveal
  const [displayScore, setDisplayScore] = useState<number>(() => (isAnimationDisabled ? correctCount : 0));
  const [displayPercentage, setDisplayPercentage] = useState<number>(() => (isAnimationDisabled ? percentage : 0));
  const [isRevealing, setIsRevealing] = useState<boolean>(() => !isAnimationDisabled);
  const [revealComplete, setRevealComplete] = useState<boolean>(() => isAnimationDisabled);

  // Score Reveal Animation
  useEffect(() => {
    if (isAnimationDisabled) {
      setDisplayScore(correctCount);
      setDisplayPercentage(percentage);
      setRevealComplete(true);
      setIsRevealing(false);
      if (percentage >= 70) {
        try {
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#34d399', '#a3e635', '#38bdf8', '#fbbf24']
          });
        } catch {}
      }
      return;
    }

    setIsRevealing(true);
    setRevealComplete(false);
    setDisplayScore(0);
    setDisplayPercentage(0);

    let animationFrameId: number;
    const duration = 1500; // ms
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // easeOutCubic curve
      const eased = 1 - Math.pow(1 - progress, 3);

      const currentScore = Math.round(correctCount * eased);
      const currentPct = Math.round(percentage * eased);

      setDisplayScore(currentScore);
      setDisplayPercentage(currentPct);

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(step);
      } else {
        setDisplayScore(correctCount);
        setDisplayPercentage(percentage);
        setRevealComplete(true);
        setIsRevealing(false);

        if (percentage >= 70) {
          try {
            confetti({
              particleCount: 95,
              spread: 75,
              origin: { y: 0.6 },
              colors: ['#34d399', '#a3e635', '#38bdf8', '#fbbf24']
            });
          } catch {}
        }
      }
    };

    animationFrameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animationFrameId);
  }, [correctCount, percentage, isAnimationDisabled]);

  const handleReplayReveal = () => {
    setIsRevealing(true);
    setRevealComplete(false);
    setDisplayScore(0);
    setDisplayPercentage(0);

    const duration = 1400;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);

      setDisplayScore(Math.round(correctCount * eased));
      setDisplayPercentage(Math.round(percentage * eased));

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        setDisplayScore(correctCount);
        setDisplayPercentage(percentage);
        setRevealComplete(true);
        setIsRevealing(false);
        if (percentage >= 70) {
          try {
            confetti({
              particleCount: 80,
              spread: 70,
              origin: { y: 0.6 },
              colors: ['#34d399', '#a3e635', '#38bdf8', '#fbbf24']
            });
          } catch {}
        }
      }
    };

    requestAnimationFrame(step);
  };

  const handleSkipReveal = () => {
    setDisplayScore(correctCount);
    setDisplayPercentage(percentage);
    setRevealComplete(true);
    setIsRevealing(false);
    if (percentage >= 70) {
      try {
        confetti({
          particleCount: 60,
          spread: 60,
          origin: { y: 0.6 },
          colors: ['#34d399', '#a3e635', '#38bdf8', '#fbbf24']
        });
      } catch {}
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m > 0 ? `${m}m ` : ''}${s}s`;
  };

  const getScoreAssessment = () => {
    if (percentage >= 90) return { title: 'Exceptional Mastery!', desc: 'Outstanding precision and deep conceptual grasp of the NCERT standard.', color: 'text-emerald-400', badge: 'Tier 1 • Master' };
    if (percentage >= 75) return { title: 'Great Performance!', desc: 'Strong understanding with minor review needed on nuanced points.', color: 'text-lime-400', badge: 'Tier 2 • Proficient' };
    if (percentage >= 50) return { title: 'Solid Foundation', desc: 'Good baseline recall, practice recommended on multi-step concepts.', color: 'text-amber-400', badge: 'Tier 3 • Developing' };
    return { title: 'Conceptual Review Needed', desc: 'Review the chapter summaries and rationales below to reinforce fundamentals.', color: 'text-rose-400', badge: 'Needs Reinforcement' };
  };

  const assessment = getScoreAssessment();

  const handleQuickCopyScore = () => {
    const shareText = `I scored ${correctCount}/${questions.length} (${percentage}%) in ${config.class} ${config.subject} on U Quiz AI! 🚀 Practice here: https://uquizzes.vercel.app`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const filteredQuestions = questions.map((q, idx) => ({ q, idx })).filter(({ q, idx }) => {
    const isCorrect = userAnswers[idx] && userAnswers[idx]?.trim() === q.correctAnswer.trim();
    if (filterMode === 'correct') return isCorrect;
    if (filterMode === 'incorrect') return !isCorrect;
    return true;
  });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      
      {/* Top Navigation Bar */}
      <div className="flex items-center justify-between gap-4">
        {onBackHome && (
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-emerald-400 text-xs font-semibold transition-all cursor-pointer shadow-sm active:scale-95"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </button>
        )}
        <div className="flex items-center gap-2">
          <button
            onClick={onNewQuiz}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-all shadow-md shadow-emerald-500/20 active:scale-95 cursor-pointer"
          >
            <span>Start New Quiz</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Cloud Sync Status Indicator */}
      {user ? (
        <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-emerald-400" />
            <span>Saved to Cloud for {user.displayName || user.email}</span>
          </div>
          <span className="text-[10px] text-emerald-300/80 uppercase tracking-wider">Cloud Synchronized</span>
        </div>
      ) : (
        <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-900 border border-slate-800 text-slate-300 text-xs">
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-slate-400" />
            <span>Result saved locally. Sign in with Google to sync across all your devices.</span>
          </div>
          {onSignIn && (
            <button
              onClick={onSignIn}
              className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      )}

      {/* Save to Cloud Vault Success Alert */}
      {savedSuccessMessage && (
        <div className="p-3.5 rounded-2xl bg-purple-500/15 border border-purple-500/40 text-purple-300 flex items-center justify-between text-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
            <span>{savedSuccessMessage}</span>
          </div>
          <span className="text-[10px] font-mono text-purple-400 font-bold uppercase tracking-wider">Stored in Vault</span>
        </div>
      )}

      {/* Hero Scorecard Banner with Animated Score Reveal Gauge */}
      <div className="relative rounded-3xl border border-slate-800 bg-gradient-to-b from-slate-900 via-slate-900/90 to-slate-950 p-6 sm:p-10 shadow-2xl overflow-hidden text-center space-y-6 animate-score-card">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-4">
          
          {/* Animated Circular Gauge & Score Reveal Area */}
          <div className="flex flex-col items-center justify-center py-2">
            <div className="relative w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center">
              {/* Ambient Glow Aura */}
              <div 
                className={`absolute inset-4 rounded-full blur-2xl transition-opacity duration-700 pointer-events-none ${
                  displayPercentage >= 75
                    ? 'bg-emerald-500/20'
                    : displayPercentage >= 50
                    ? 'bg-amber-500/20'
                    : 'bg-rose-500/20'
                } ${revealComplete ? 'opacity-100 animate-score-aura' : 'opacity-40'}`} 
              />

              {/* Circular Gauge SVG */}
              <svg 
                className="w-full h-full -rotate-90 transform drop-shadow-xl" 
                viewBox="0 0 160 160"
              >
                <defs>
                  <linearGradient id="scoreGaugeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    {displayPercentage >= 75 ? (
                      <>
                        <stop offset="0%" stopColor="#10b981" />
                        <stop offset="100%" stopColor="#06b6d4" />
                      </>
                    ) : displayPercentage >= 50 ? (
                      <>
                        <stop offset="0%" stopColor="#f59e0b" />
                        <stop offset="100%" stopColor="#fbbf24" />
                      </>
                    ) : (
                      <>
                        <stop offset="0%" stopColor="#f43f5e" />
                        <stop offset="100%" stopColor="#fb7185" />
                      </>
                    )}
                  </linearGradient>
                </defs>
                {/* Background Ring Track */}
                <circle
                  cx="80"
                  cy="80"
                  r="66"
                  fill="transparent"
                  stroke="#1e293b"
                  strokeWidth="10"
                />
                {/* Animated Dynamic Foreground Arc */}
                <circle
                  cx="80"
                  cy="80"
                  r="66"
                  fill="transparent"
                  stroke="url(#scoreGaugeGrad)"
                  strokeWidth="11"
                  strokeDasharray="414.69"
                  strokeDashoffset={414.69 - (414.69 * displayPercentage) / 100}
                  strokeLinecap="round"
                  className="transition-[stroke-dashoffset] duration-75 ease-out"
                />
              </svg>

              {/* Center Content in Circular Gauge */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
                <span className={`text-4xl sm:text-5xl font-black font-display tracking-tight ${
                  displayPercentage >= 75 ? 'text-emerald-400' : displayPercentage >= 50 ? 'text-amber-400' : 'text-rose-400'
                }`}>
                  {displayPercentage}%
                </span>
                <span className="text-xs sm:text-sm font-bold text-slate-200 font-display mt-0.5">
                  {displayScore} / {questions.length}
                </span>
                <span className="text-[10px] text-slate-400 font-mono uppercase tracking-wider mt-0.5">
                  NCERT Score
                </span>
              </div>
            </div>

            {/* Animation Status & Replay/Skip Controls */}
            <div className="flex items-center gap-3 mt-3">
              {isRevealing ? (
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs text-slate-400 font-mono">Revealing score...</span>
                  <button
                    type="button"
                    onClick={handleSkipReveal}
                    className="ml-2 px-2.5 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-[11px] font-mono transition-colors cursor-pointer"
                  >
                    Skip
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleReplayReveal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-emerald-400 text-xs font-semibold transition-all cursor-pointer shadow-sm active:scale-95"
                  title="Replay the cinematic score reveal animation"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Replay Reveal Animation</span>
                </button>
              )}
            </div>
          </div>

          {/* Assessment Badge & Title with animated entrance */}
          <div className="space-y-2 pt-2">
            <div className={`transition-all duration-500 ${revealComplete ? 'opacity-100 scale-100 animate-badge-pop' : 'opacity-40 scale-95'}`}>
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-bold shadow-sm">
                <Award className="w-3.5 h-3.5" />
                <span>{assessment.badge}</span>
              </div>
            </div>

            <h1 className={`text-3xl sm:text-4xl font-extrabold font-display transition-all duration-300 ${assessment.color} ${revealComplete ? 'opacity-100' : 'opacity-60'}`}>
              {revealComplete ? assessment.title : 'Calculating Mastery...'}
            </h1>

            <p className="text-slate-300 text-sm max-w-lg mx-auto transition-opacity duration-300">
              {revealComplete ? assessment.desc : 'Synthesizing your assessment against 2026-27 NCERT standards...'}
            </p>
          </div>
        </div>

        {/* Quick Meta Breakdown Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-slate-800/80 text-left">
          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/60">
            <span className="text-[11px] text-slate-500 font-medium block">Grade & Subject</span>
            <span className="text-xs font-bold text-white font-display truncate block mt-0.5">
              {config.class} • {config.subject}
            </span>
          </div>
          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/60">
            <span className="text-[11px] text-slate-500 font-medium block">Cognitive Demand</span>
            <span className="text-xs font-bold text-amber-400 font-mono block mt-0.5">
              {config.strength}
            </span>
          </div>
          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/60">
            <span className="text-[11px] text-slate-500 font-medium block">Total Time</span>
            <span className="text-xs font-bold text-cyan-400 font-mono block mt-0.5">
              {formatTime(timeSpentSeconds)}
            </span>
          </div>
          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/60">
            <span className="text-[11px] text-slate-500 font-medium block">Pacing Speed</span>
            <span className="text-xs font-bold text-slate-300 font-mono block mt-0.5">
              ~{avgTimePerQ}s / question
            </span>
          </div>
        </div>

        {/* Main High-Impact Social & Cloud Actions */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          
          {/* Share Score in Image Format directly through device */}
          <button
            onClick={() => setIsExportImageModalOpen(true)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-gradient-to-r from-emerald-400 to-lime-400 hover:from-emerald-300 hover:to-lime-300 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-500/25 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Image className="w-4 h-4" />
            <span>Share Scorecard Image</span>
          </button>

          {/* Save Quiz Rationale Solution in Image Format */}
          <button
            onClick={() => handleOpenRationaleExport(0)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-teal-500/25 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Save Solution Rationale Image</span>
          </button>

          {/* Store Quiz to Cloud Vault (50 limit) */}
          <button
            onClick={() => setIsSaveQuizModalOpen(true)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-400 hover:to-indigo-400 text-white font-extrabold text-xs shadow-lg shadow-purple-500/25 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Database className="w-4 h-4" />
            <span>Store Quiz to Cloud Vault (Max 50)</span>
          </button>

          {/* Share Quiz Challenge Link for friends to play */}
          <button
            onClick={() => setIsShareQuizModalOpen(true)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Globe className="w-4 h-4 text-emerald-400" />
            <span>Share Quiz Link</span>
          </button>

          {/* Share Text Reminder / Challenge */}
          <button
            onClick={() => setIsReminderModalOpen(true)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 font-bold text-xs transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Bell className="w-4 h-4 text-amber-400" />
            <span>Send Reminder / Challenge</span>
          </button>

          {/* View Leaderboard Ranking */}
          {onNavigateLeaderboard && (
            <button
              onClick={onNavigateLeaderboard}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs transition-all hover:scale-[1.02] cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Leaderboard Standings</span>
            </button>
          )}
        </div>

        {/* Secondary Quiz Workflow Actions */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 border-t border-slate-800/60">
          <button
            onClick={onRetakeSame}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
            <span>Retake Same Quiz</span>
          </button>

          {missedQuestionsList.length > 0 && (
            <button
              onClick={() => onRetakeMissed(missedQuestionsList)}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 text-xs font-semibold transition-all cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry {missedQuestionsList.length} Missed</span>
            </button>
          )}

          <button
            onClick={onNewQuiz}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>New Custom Quiz</span>
          </button>

          <button
            onClick={handleQuickCopyScore}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 text-xs transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{copied ? 'Copied Text!' : 'Copy Score Text'}</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 text-xs transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Recharts Performance Trend Visualization (Last 10 Sessions) */}
      <PerformanceTrendChart
        currentSession={{
          percentage,
          score: correctCount,
          total: questions.length,
          subject: config.subject,
          grade: config.class,
          timestamp: Date.now(),
          timeSpentSeconds
        }}
        user={user}
      />

      {/* Question Analysis & Rationales Section */}
      <div className="space-y-6">
        
        {/* Header & Filter Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold font-display text-white">
              Item-by-Item NCERT Analysis
            </h2>
            <p className="text-xs text-slate-400">
              Detailed step-by-step conceptual rationale for each question
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                filterMode === 'all'
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              All ({questions.length})
            </button>
            <button
              onClick={() => setFilterMode('incorrect')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                filterMode === 'incorrect'
                  ? 'bg-rose-500 text-white font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Missed ({questions.length - correctCount})
            </button>
            <button
              onClick={() => setFilterMode('correct')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                filterMode === 'correct'
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Correct ({correctCount})
            </button>
          </div>
        </div>

        {/* Question Review Cards List */}
        <div className="space-y-4">
          {filteredQuestions.length === 0 ? (
            <div className="text-center py-12 rounded-2xl border border-slate-800 bg-slate-900/30 text-slate-500 text-sm">
              No questions in this filter view.
            </div>
          ) : (
            filteredQuestions.map(({ q, idx }) => {
              const userAns = userAnswers[idx];
              const isCorrect = userAns && userAns.trim() === q.correctAnswer.trim();
              const isSkipped = userAns === null;

              return (
                <div
                  key={idx}
                  style={{ animationDelay: `${Math.min(idx * 45, 450)}ms` }}
                  className={`rounded-2xl border p-6 space-y-4 transition-all animate-fade-in-up ${
                    isCorrect
                      ? 'bg-emerald-950/10 border-emerald-900/40'
                      : isSkipped
                      ? 'bg-slate-900/40 border-slate-800'
                      : 'bg-rose-950/10 border-rose-900/40'
                  }`}
                >
                  {/* Status header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-400">
                        Q{idx + 1}
                      </span>
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold font-mono border ${
                        isCorrect
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : isSkipped
                          ? 'bg-slate-800 border-slate-700 text-slate-400'
                          : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                      }`}>
                        {isCorrect ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Correct</span>
                          </>
                        ) : isSkipped ? (
                          <>
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>Skipped</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Incorrect</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Question Prompt */}
                  <div className="text-base font-semibold text-white leading-relaxed">
                    <MathText content={q.question} />
                  </div>

                  {/* Options Evaluation Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {q.options.map((opt, oIdx) => {
                      const isSelected = userAns === opt;
                      const isTheCorrectOption = opt.trim() === q.correctAnswer.trim();

                      return (
                        <div
                          key={oIdx}
                          className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                            isTheCorrectOption
                              ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200 font-semibold'
                              : isSelected
                              ? 'bg-rose-500/15 border-rose-500/50 text-rose-200 line-through'
                              : 'bg-slate-950/40 border-slate-800/80 text-slate-400'
                          }`}
                        >
                          <div className="flex-1">
                            <MathText content={opt} />
                          </div>
                          {isTheCorrectOption && (
                            <span className="text-[10px] uppercase font-mono font-bold text-emerald-400 shrink-0">
                              Correct Key
                            </span>
                          )}
                          {isSelected && !isTheCorrectOption && (
                            <span className="text-[10px] uppercase font-mono font-bold text-rose-400 shrink-0">
                              Your Answer
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* NCERT Concept Rationale Box */}
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 text-emerald-400 font-bold font-mono">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>NCERT Concept Rationale:</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenRationaleExport(idx)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-xs font-semibold transition-all cursor-pointer hover:scale-105 active:scale-95"
                        title="Save this question's complete rationale solution in high-resolution image format"
                      >
                        <Image className="w-3.5 h-3.5" />
                        <span>Save Solution as Image</span>
                      </button>
                    </div>
                    <div className="text-slate-300 leading-relaxed">
                      <MathText content={q.explanation} />
                    </div>
                  </div>

                </div>
              );
            })
          )}
        </div>

      </div>

      {/* Export Question Rationale Solution Image Modal */}
      {isRationaleExportModalOpen && (
        <RationaleExportModal
          config={config}
          questions={questions}
          userAnswers={userAnswers}
          initialQuestionIndex={selectedRationaleIndex}
          user={user}
          onClose={() => setIsRationaleExportModalOpen(false)}
        />
      )}

      {/* Export Scorecard Image Modal */}
      {isExportImageModalOpen && (
        <ScorecardExportModal
          config={config}
          questions={questions}
          userAnswers={userAnswers}
          timeSpentSeconds={timeSpentSeconds}
          user={user}
          onClose={() => setIsExportImageModalOpen(false)}
        />
      )}

      {/* Share Quiz Challenge Modal */}
      {isShareQuizModalOpen && (
        <ShareQuizModal
          config={config}
          questions={questions}
          user={user}
          onClose={() => setIsShareQuizModalOpen(false)}
        />
      )}

      {/* Share Reminder Modal */}
      {isReminderModalOpen && (
        <ShareReminderModal
          quizTitle={`${config.class} ${config.subject}`}
          config={config}
          myScore={{ score: correctCount, total: questions.length }}
          onClose={() => setIsReminderModalOpen(false)}
        />
      )}

      {/* Save to Cloud Vault Modal */}
      {isSaveQuizModalOpen && (
        <SaveQuizModal
          config={config}
          questions={questions}
          user={user}
          onClose={() => setIsSaveQuizModalOpen(false)}
          onSaved={(savedRecord) => {
            setIsSaveQuizModalOpen(false);
            setSavedSuccessMessage(`Successfully stored "${savedRecord.title}" in your Cloud Vault!`);
            setTimeout(() => setSavedSuccessMessage(null), 4000);
          }}
          onSignIn={() => {
            setIsSaveQuizModalOpen(false);
            if (onSignIn) onSignIn();
          }}
        />
      )}

    </div>
  );
};
