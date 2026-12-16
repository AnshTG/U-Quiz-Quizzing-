import React, { useState, useEffect, useCallback, useRef } from 'react';
import { QuizConfig, Question, UserProfile } from '../types';
import { MathText } from './MathText';
import { WebImageViewer } from './WebImageViewer';
import { 
  Clock, 
  Flag, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle2, 
  AlertTriangle, 
  Grid, 
  X, 
  RotateCcw, 
  Sparkles,
  HelpCircle,
  ArrowLeft,
  ShieldAlert,
  EyeOff
} from 'lucide-react';
import { reportExamTabSwitchAnomaly } from '../services/securityService';
import { triggerHaptic } from '../services/haptics';
import { ModalPortal } from './ModalPortal';

interface QuizViewProps {
  config: QuizConfig;
  questions: Question[];
  user?: UserProfile | null;
  onSubmitQuiz: (userAnswers: (string | null)[], timeSpentSeconds: number) => void;
  onQuitQuiz: () => void;
}

export const QuizView: React.FC<QuizViewProps> = ({
  config,
  questions,
  user,
  onSubmitQuiz,
  onQuitQuiz,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<(string | null)[]>(
    new Array(questions.length).fill(null)
  );
  const [flaggedQuestions, setFlaggedQuestions] = useState<boolean[]>(
    new Array(questions.length).fill(false)
  );
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [isNavigatorOpen, setIsNavigatorOpen] = useState(false);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isQuitModalOpen, setIsQuitModalOpen] = useState(false);

  // Anti-Tamper & Academic Proctoring states
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [showProctorWarning, setShowProctorWarning] = useState(false);

  // Swipe-to-navigate & slide transition states
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev' | null>(null);
  const [swipeCue, setSwipeCue] = useState<'next' | 'prev' | 'boundary-start' | 'boundary-end' | null>(null);
  const questionCardRef = useRef<HTMLDivElement>(null);
  const touchGestureRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startTime: number;
    lastDx: number;
    lockedAxis: 'none' | 'x' | 'y';
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    lastDx: 0,
    lockedAxis: 'none',
  });

  const totalTimeLimitSeconds = (config.timeLimitMinutes || 0) * 60;
  const isTimed = totalTimeLimitSeconds > 0;
  const remainingSeconds = isTimed ? Math.max(0, totalTimeLimitSeconds - secondsElapsed) : 0;

  // Exam Proctoring: Detect Tab switching and Window Blur
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerHaptic('warning');
        setTabSwitchCount(prev => {
          const nextCount = prev + 1;
          setShowProctorWarning(true);

          // If repeated tab switching occurs (>= 3 times), log a security incident for admin review
          if (nextCount === 3 || nextCount === 6) {
            reportExamTabSwitchAnomaly(
              nextCount,
              `${config.class || 'NCERT'} ${config.subject || 'Assessment'}`,
              user
            );
          }
          return nextCount;
        });
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      // Disallow right-click context menu during exam
      e.preventDefault();
      triggerHaptic('warning');
      setShowProctorWarning(true);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('contextmenu', handleContextMenu);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [config.class, config.subject, user]);

  // Timer interval
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsElapsed(prev => {
        if (isTimed && prev + 1 >= totalTimeLimitSeconds) {
          clearInterval(timer);
          // Auto submit when time expires
          triggerHaptic('success');
          onSubmitQuiz(userAnswers, totalTimeLimitSeconds);
          return totalTimeLimitSeconds;
        }
        return prev + 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isTimed, totalTimeLimitSeconds, userAnswers]);

  // Format seconds to mm:ss
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const currentQ = questions[currentIndex];
  const currentAnswer = userAnswers[currentIndex];
  const isFlagged = flaggedQuestions[currentIndex];
  const isMultiple = !!currentQ.isMultiple;

  // Selected options array for current question
  const currentSelectedOptions = React.useMemo(() => {
    if (!currentAnswer) return [];
    if (isMultiple) {
      return currentAnswer.split(' | ').map(s => s.trim()).filter(Boolean);
    }
    return [currentAnswer];
  }, [currentAnswer, isMultiple]);

  const handleSelectOption = (option: string) => {
    triggerHaptic('selection');
    setUserAnswers(prev => {
      const updated = [...prev];
      const existing = updated[currentIndex];

      if (isMultiple) {
        let currentList = existing ? existing.split(' | ').map(s => s.trim()).filter(Boolean) : [];
        if (currentList.includes(option)) {
          // Deselect
          currentList = currentList.filter(o => o !== option);
        } else {
          // Select
          currentList = [...currentList, option];
        }
        updated[currentIndex] = currentList.length > 0 ? currentList.join(' | ') : null;
      } else {
        // Single choice: Clicking already selected option deselects it!
        if (existing === option) {
          updated[currentIndex] = null;
        } else {
          updated[currentIndex] = option;
        }
      }
      return updated;
    });
  };

  const handleToggleFlag = () => {
    triggerHaptic('warning');
    setFlaggedQuestions(prev => {
      const updated = [...prev];
      updated[currentIndex] = !updated[currentIndex];
      return updated;
    });
  };

  const navigateToQuestion = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= questions.length || nextIdx === currentIndex) return;
      triggerHaptic('navigate');
      setSlideDirection(nextIdx > currentIndex ? 'next' : 'prev');
      setCurrentIndex(nextIdx);
    },
    [currentIndex, questions.length]
  );

  // Check if touch originated inside a horizontally scrollable area (e.g. wide KaTeX equations)
  const isInsideHorizontalScroller = (target: EventTarget | null): boolean => {
    let el = target as HTMLElement | null;
    const boundary = questionCardRef.current;
    while (el && el !== boundary) {
      if (el.scrollWidth > el.clientWidth + 4) {
        const overflowX = window.getComputedStyle(el).overflowX;
        if (overflowX === 'auto' || overflowX === 'scroll') {
          return true;
        }
      }
      el = el.parentElement;
    }
    return false;
  };

  const resetCardDragPosition = (animate: boolean = true) => {
    const card = questionCardRef.current;
    if (card) {
      card.style.transition = animate
        ? 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)'
        : 'none';
      card.style.transform = 'translate3d(0px, 0, 0)';
    }
    setSwipeCue(null);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isSubmitModalOpen || isQuitModalOpen || isNavigatorOpen) return;
    if (e.touches.length !== 1) {
      touchGestureRef.current.active = false;
      return;
    }
    if (isInsideHorizontalScroller(e.target)) {
      touchGestureRef.current.active = false;
      return;
    }

    const touch = e.touches[0];
    touchGestureRef.current = {
      active: true,
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: performance.now(),
      lastDx: 0,
      lockedAxis: 'none',
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const gesture = touchGestureRef.current;
    if (!gesture.active || e.touches.length !== 1) return;

    const touch = e.touches[0];
    const dx = touch.clientX - gesture.startX;
    const dy = touch.clientY - gesture.startY;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    if (gesture.lockedAxis === 'none') {
      if (absDx < 10 && absDy < 10) return;
      if (absDy > absDx * 1.15) {
        gesture.lockedAxis = 'y';
        return;
      }
      if (absDx > absDy * 1.25) {
        gesture.lockedAxis = 'x';
      } else {
        return;
      }
    }

    if (gesture.lockedAxis !== 'x') return;

    gesture.lastDx = dx;

    const canGoNext = currentIndex < questions.length - 1;
    const canGoPrev = currentIndex > 0;

    let visualShift = 0;
    if (dx < 0) {
      visualShift = canGoNext
        ? Math.max(-108, dx * 0.52)
        : Math.max(-26, dx * 0.18);
      if (absDx >= 24) {
        setSwipeCue(canGoNext ? 'next' : 'boundary-end');
      } else {
        setSwipeCue(null);
      }
    } else if (dx > 0) {
      visualShift = canGoPrev
        ? Math.min(108, dx * 0.52)
        : Math.min(26, dx * 0.18);
      if (absDx >= 24) {
        setSwipeCue(canGoPrev ? 'prev' : 'boundary-start');
      } else {
        setSwipeCue(null);
      }
    }

    const card = questionCardRef.current;
    if (card) {
      card.style.transition = 'none';
      card.style.transform = `translate3d(${visualShift}px, 0, 0)`;
    }
  };

  const handleTouchEnd = () => {
    const gesture = touchGestureRef.current;
    if (!gesture.active) return;
    gesture.active = false;

    if (gesture.lockedAxis !== 'x') {
      resetCardDragPosition(false);
      return;
    }

    const dx = gesture.lastDx;
    const absDx = Math.abs(dx);
    const elapsed = Math.max(performance.now() - gesture.startTime, 1);
    const velocity = absDx / elapsed;
    const shouldTrigger = absDx >= 54 || (absDx >= 28 && velocity >= 0.32);

    if (shouldTrigger) {
      if (dx < 0 && currentIndex < questions.length - 1) {
        resetCardDragPosition(false);
        navigateToQuestion(currentIndex + 1);
        return;
      }
      if (dx > 0 && currentIndex > 0) {
        resetCardDragPosition(false);
        navigateToQuestion(currentIndex - 1);
        return;
      }
      if ((dx < 0 && currentIndex >= questions.length - 1) || (dx > 0 && currentIndex <= 0)) {
        triggerHaptic('warning');
      }
    }

    resetCardDragPosition(true);
  };

  // Keyboard shortcut listener (A, B, C, D or 1, 2, 3, 4)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSubmitModalOpen || isQuitModalOpen || isNavigatorOpen) return;
      
      const key = e.key.toUpperCase();
      if (['A', '1'].includes(key) && currentQ.options[0]) handleSelectOption(currentQ.options[0]);
      if (['B', '2'].includes(key) && currentQ.options[1]) handleSelectOption(currentQ.options[1]);
      if (['C', '3'].includes(key) && currentQ.options[2]) handleSelectOption(currentQ.options[2]);
      if (['D', '4'].includes(key) && currentQ.options[3]) handleSelectOption(currentQ.options[3]);
      if (key === 'F') handleToggleFlag();
      if (e.key === 'ArrowRight' && currentIndex < questions.length - 1) navigateToQuestion(currentIndex + 1);
      if (e.key === 'ArrowLeft' && currentIndex > 0) navigateToQuestion(currentIndex - 1);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, currentQ, isSubmitModalOpen, isQuitModalOpen, isNavigatorOpen, navigateToQuestion]);

  const answeredCount = userAnswers.filter(a => a !== null).length;
  const flaggedCount = flaggedQuestions.filter(f => f).length;
  const progressPercent = Math.round(((currentIndex + 1) / questions.length) * 100);

  const optionLetters = ['A', 'B', 'C', 'D'];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      
      {/* Top Header / Assessment HUD */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm dark:shadow-none">
        
        {/* Meta badges & Exit Button */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsQuitModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-500/30 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Leave this quiz"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Leave Quiz</span>
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold font-display text-slate-900 dark:text-white">{config.class}</span>
              <span className="text-slate-400 dark:text-slate-600">&middot;</span>
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{config.subject}</span>
              <span className="text-slate-400 dark:text-slate-600">&middot;</span>
              <span className={`text-[11px] font-mono font-bold ${
                config.strength === 'Hard'
                  ? 'text-rose-700 dark:text-rose-400'
                  : config.strength === 'Medium'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}>
                {config.strength}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Question {currentIndex + 1} of {questions.length}
            </span>
          </div>
        </div>

        {/* Timer and Navigator triggers */}
        <div className="flex items-center gap-3">
          {/* Timer widget */}
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-mono font-bold tabular-nums ${
            isTimed && remainingSeconds < 60
              ? 'bg-rose-500/10 border-rose-500 text-rose-700 dark:text-rose-400'
              : 'bg-slate-50 dark:bg-[#111722] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
          }`}>
            <Clock className={`w-3.5 h-3.5 ${isTimed && remainingSeconds < 60 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`} />
            <span>
              {isTimed ? formatTime(remainingSeconds) : formatTime(secondsElapsed)}
            </span>
            {isTimed && <span className="text-[10px] text-slate-500">left</span>}
          </div>

          {/* Question Grid Navigator Button */}
          <button
            onClick={() => setIsNavigatorOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#111722] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
          >
            <Grid className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden sm:inline">Overview</span>
            <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
              {answeredCount}/{questions.length}
            </span>
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-200 dark:bg-[#111722] border border-slate-300/70 dark:border-slate-800/80 h-1.5 rounded-full overflow-hidden">
        <div 
          className="bg-emerald-500 h-full transition-all duration-300 rounded-full"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Exam Proctor Notice / Tab-Switching Warning */}
      {showProctorWarning && (
        <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs animate-in fade-in slide-in-from-top-2 ${
          tabSwitchCount >= 3 
            ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-300' 
            : 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300'
        }`}>
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <span className="font-bold">Academic Integrity Proctor: </span>
              {tabSwitchCount >= 3 ? (
                <span>
                  Repeated tab switches detected ({tabSwitchCount} times). An integrity incident has been registered with system administrators.
                </span>
              ) : (
                <span>
                  Tab switch or window unfocus detected ({tabSwitchCount}/3). Please remain focused on the exam view to ensure an unflagged score.
                </span>
              )}
            </div>
          </div>
          <button
            onClick={() => setShowProctorWarning(false)}
            className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Question Card (Touch Swipeable on Mobile) */}
      <div
        ref={questionCardRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          touchGestureRef.current.active = false;
          resetCardDragPosition(true);
        }}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-6 sm:p-9 relative touch-pan-y select-none sm:select-auto overflow-hidden shadow-sm dark:shadow-none"
      >
        {/* Active Swipe Edge Feedback Pill */}
        {swipeCue && (
          <div
            className={`pointer-events-none absolute top-3 z-20 px-3 py-1 rounded-lg border text-[11px] font-mono font-bold flex items-center gap-1.5 shadow-lg ${
              swipeCue === 'prev'
                ? 'left-3 bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : swipeCue === 'next'
                ? 'right-3 bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : swipeCue === 'boundary-start'
                ? 'left-3 bg-slate-100 dark:bg-[#111722] border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                : 'right-3 bg-slate-100 dark:bg-[#111722] border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
            }`}
          >
            {swipeCue === 'prev' && (
              <>
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous Q{currentIndex}</span>
              </>
            )}
            {swipeCue === 'next' && (
              <>
                <span>Next Q{currentIndex + 2}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </>
            )}
            {swipeCue === 'boundary-start' && <span>First Question</span>}
            {swipeCue === 'boundary-end' && <span>Last Question</span>}
          </div>
        )}

        <div
          key={currentIndex}
          className={`space-y-8 ${
            slideDirection === 'next'
              ? 'animate-quiz-slide-next'
              : slideDirection === 'prev'
              ? 'animate-quiz-slide-prev'
              : ''
          }`}
        >
        {/* Question Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-mono text-xs font-bold">
              Q{currentIndex + 1}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              {isMultiple ? 'Multiple Choice (Select all that apply)' : 'Single Choice (Click to select/deselect)'}
            </span>
          </div>

          <button
            data-haptic="custom"
            onClick={handleToggleFlag}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all border cursor-pointer ${
              isFlagged
                ? 'bg-amber-500/15 dark:bg-amber-500/20 border-amber-500/50 text-amber-700 dark:text-amber-300'
                : 'bg-slate-100 dark:bg-slate-800/60 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:border-amber-500/40'
            }`}
          >
            <Flag className={`w-3.5 h-3.5 ${isFlagged ? 'fill-amber-500 dark:fill-amber-400' : ''}`} />
            <span>{isFlagged ? 'Flagged' : 'Flag'}</span>
          </button>
        </div>

        {/* Question Text with Math rendering */}
        <div className="text-lg sm:text-xl md:text-2xl font-medium text-slate-900 dark:text-white leading-relaxed">
          <MathText content={currentQ.question} />
        </div>

        {/* Reference Visual Panel (Internet Image / Archived Figure) */}
        {currentQ.diagram && <WebImageViewer diagram={currentQ.diagram} />}

        {/* 4 Options Grid */}
        <div className="space-y-3 pt-2">
          {currentQ.options.map((option, optIdx) => {
            const isSelected = currentSelectedOptions.includes(option);
            const letter = optionLetters[optIdx];

            return (
              <button
                key={optIdx}
                type="button"
                data-haptic="custom"
                onClick={() => handleSelectOption(option)}
                className={`anim-card-hover w-full p-4 sm:p-5 rounded-2xl border text-left transition-all duration-150 flex items-center gap-4 group cursor-pointer ${
                  isSelected
                    ? 'anim-option-selected bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 dark:border-emerald-400 text-slate-900 dark:text-white shadow-md shadow-emerald-500/10'
                    : 'bg-slate-50 dark:bg-slate-950/50 hover:bg-slate-100 dark:hover:bg-slate-900 border-slate-200 dark:border-slate-800/80 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {/* Option Badge (A/B/C/D) */}
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-mono font-bold text-sm shrink-0 transition-all ${
                  isSelected
                    ? 'bg-emerald-500 text-slate-950 shadow-md font-extrabold scale-105'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-400 group-hover:bg-slate-300 dark:group-hover:bg-slate-700 group-hover:text-slate-900 dark:group-hover:text-white'
                }`}>
                  {letter}
                </div>

                {/* Option Text with Math rendering */}
                <div className="flex-1 text-sm sm:text-base font-normal">
                  <MathText content={option} />
                </div>

                {/* Selection Icon (Checkbox for multiple, radio for single) */}
                <div className={`w-5 h-5 ${isMultiple ? 'rounded-lg' : 'rounded-full'} border flex items-center justify-center shrink-0 transition-colors ${
                  isSelected
                    ? 'border-emerald-500 dark:border-emerald-400 bg-emerald-500 dark:bg-emerald-400 text-slate-950'
                    : 'border-slate-400 dark:border-slate-700 group-hover:border-slate-500'
                }`}>
                  {isSelected && (
                    isMultiple ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-slate-950" />
                    ) : (
                      <div className="w-2 h-2 rounded-full bg-slate-950" />
                    )
                  )}
                </div>
              </button>
            );
          })}
        </div>

        </div>
      </div>

      {/* Bottom Action Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm dark:shadow-none">
        
        {/* Left: Previous */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-haptic="custom"
            disabled={currentIndex === 0}
            onClick={() => navigateToQuestion(currentIndex - 1)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 disabled:opacity-30 disabled:pointer-events-none text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>
        </div>

        {/* Center shortcuts / mobile swipe hint */}
        <div className="flex md:hidden items-center gap-1 text-[11px] font-mono text-slate-500">
          <span>Swipe &larr; &rarr;</span>
        </div>

        <div className="hidden md:flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
          <span>Keys:</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">A-D</span>
          <span>select</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">&larr; &rarr;</span>
          <span>nav</span>
        </div>

        {/* Right: Next / Submit */}
        <div className="flex items-center gap-2">
          {currentIndex < questions.length - 1 ? (
            <button
              type="button"
              data-haptic="custom"
              onClick={() => navigateToQuestion(currentIndex + 1)}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsSubmitModalOpen(true)}
              className="flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Submit Assessment</span>
            </button>
          )}
        </div>

      </div>

      {/* Question Navigator Drawer / Modal */}
      {isNavigatorOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200" onClick={() => setIsNavigatorOpen(false)}>
            <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl max-h-[92dvh] overflow-y-auto custom-scrollbar" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <Grid className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-lg font-bold font-display text-slate-900 dark:text-white">Questions Palette</h3>
              </div>
              <button 
                onClick={() => setIsNavigatorOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-4 text-xs font-mono">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
                <span className="text-slate-700 dark:text-slate-300">Answered ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-amber-500" />
                <span className="text-slate-700 dark:text-slate-300">Flagged ({flaggedCount})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700" />
                <span className="text-slate-700 dark:text-slate-300">Unanswered ({questions.length - answeredCount})</span>
              </div>
            </div>

            {/* Question Grid */}
            <div className="grid grid-cols-5 sm:grid-cols-6 gap-2.5 max-h-64 overflow-y-auto custom-scrollbar p-1">
              {questions.map((_, idx) => {
                const isAns = userAnswers[idx] !== null;
                const isFlg = flaggedQuestions[idx];
                const isCurr = currentIndex === idx;

                return (
                  <button
                    key={idx}
                    onClick={() => {
                      navigateToQuestion(idx);
                      setIsNavigatorOpen(false);
                    }}
                    className={`relative py-3 rounded-xl font-mono text-xs font-bold transition-all border cursor-pointer ${
                      isCurr
                        ? 'ring-2 ring-emerald-500 dark:ring-emerald-400 ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
                        : ''
                    } ${
                      isAns
                        ? 'bg-emerald-500/15 dark:bg-emerald-500/20 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                        : isFlg
                        ? 'bg-amber-500/15 dark:bg-amber-500/20 border-amber-500 text-amber-700 dark:text-amber-300'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{idx + 1}</span>
                    {isFlg && (
                      <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-400" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {answeredCount} of {questions.length} Answered
              </span>
              <button
                onClick={() => {
                  setIsNavigatorOpen(false);
                  setIsSubmitModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
              >
                Proceed to Submit
              </button>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* Submit Confirmation Modal */}
      {isSubmitModalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200" onClick={() => setIsSubmitModalOpen(false)}>
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 space-y-5 shadow-2xl max-h-[92dvh] overflow-y-auto custom-scrollbar" onClick={(e) => e.stopPropagation()}>
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold font-display text-slate-900 dark:text-white">Ready to Finish Assessment?</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Review your response breakdown before final evaluation
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <span className="text-xl font-bold font-display text-emerald-700 dark:text-emerald-400">{answeredCount}</span>
                <span className="block text-[10px] text-slate-600 dark:text-slate-400 font-medium">Answered</span>
              </div>
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                <span className="text-xl font-bold font-display text-amber-700 dark:text-amber-400">{flaggedCount}</span>
                <span className="block text-[10px] text-slate-600 dark:text-slate-400 font-medium">Flagged</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                <span className="text-xl font-bold font-display text-slate-700 dark:text-slate-300">
                  {questions.length - answeredCount}
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-medium">Unanswered</span>
              </div>
            </div>

            {questions.length - answeredCount > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>You have {questions.length - answeredCount} unanswered questions remaining.</span>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(false)}
                className="flex-1 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs transition-colors cursor-pointer"
              >
                Back to Test
              </button>
              <button
                type="button"
                data-haptic="custom"
                onClick={() => {
                  triggerHaptic('success');
                  setIsSubmitModalOpen(false);
                  onSubmitQuiz(userAnswers, secondsElapsed);
                }}
                className="flex-1 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
              >
                Confirm & Submit
              </button>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* Quit Quiz Modal */}
      {isQuitModalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200" onClick={() => setIsQuitModalOpen(false)}>
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5 shadow-2xl max-h-[92dvh] overflow-y-auto custom-scrollbar" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold font-display text-slate-900 dark:text-white">Quit Active Assessment?</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Your current progress on this set will not be saved.</p>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsQuitModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs transition-colors cursor-pointer"
              >
                Resume Test
              </button>
              <button
                type="button"
                onClick={onQuitQuiz}
                className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs transition-colors cursor-pointer"
              >
                Quit Quiz
              </button>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

    </div>
  );
};
