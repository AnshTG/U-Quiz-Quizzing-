import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  CalendarCheck,
  Trophy,
  X,
  Compass,
  Zap,
  Bookmark,
  HelpCircle,
  AlertTriangle,
  Gamepad2,
  ExternalLink
} from 'lucide-react';

interface DocumentationModalProps {
  isOpen: boolean;
  onClose: () => void;
  isAdmin?: boolean;
}

type DocSection =
  | 'overview'
  | 'curriculum'
  | 'quizzes'
  | 'attendance'
  | 'saved_shared'
  | 'grid_game'
  | 'faqs'
  | 'troubleshooting';

interface NavItem {
  id: DocSection;
  label: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Start', icon: <Compass className="w-4 h-4 shrink-0" /> },
  { id: 'curriculum', label: 'Subjects', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
  { id: 'quizzes', label: 'Quizzes', icon: <Zap className="w-4 h-4 shrink-0" /> },
  { id: 'attendance', label: 'Attendance', icon: <CalendarCheck className="w-4 h-4 shrink-0" /> },
  { id: 'saved_shared', label: 'Saved & Share', icon: <Bookmark className="w-4 h-4 shrink-0" /> },
  { id: 'grid_game', label: 'Grid Shift', icon: <Gamepad2 className="w-4 h-4 shrink-0" /> },
  { id: 'faqs', label: 'FAQ', icon: <HelpCircle className="w-4 h-4 shrink-0" /> },
  { id: 'troubleshooting', label: 'Help', icon: <AlertTriangle className="w-4 h-4 shrink-0" /> }
];

const FAQ_ITEMS = [
  {
    q: 'Do I need an account?',
    a: 'You can browse and take practice quizzes as a guest. Sign in to keep history, attendance, saved quizzes, and chat.'
  },
  {
    q: 'How do I join a shared quiz?',
    a: 'Open a shared link or enter the code in Join Quiz on the home or saved quizzes screen.'
  },
  {
    q: 'How does attendance work?',
    a: 'Open Attendance or finish a quiz while signed in. Your day is marked automatically.'
  },
  {
    q: 'Can I make a quiz from my own notes?',
    a: 'Yes. In Quiz Setup, switch to custom source to upload a document, image, or paste text.'
  },
  {
    q: 'How do I report an error in a question?',
    a: 'Open Settings and choose Feedback, then pick the issue type and submit.'
  },
  {
    q: 'Can I switch between Light and Dark mode?',
    a: 'Yes. Use the theme toggle in the top bar or inside Settings.'
  }
];

export const DocumentationModal: React.FC<DocumentationModalProps> = ({
  isOpen,
  onClose,
  isAdmin = false
}) => {
  const [activeSection, setActiveSection] = useState<DocSection>('overview');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Manual"
    >
      <div
        className="w-full max-w-4xl h-[88vh] sm:h-[82vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600/15 border border-emerald-600/30 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
              <BookOpen className="w-4 h-4" />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white font-display">
              Manual
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col sm:flex-row min-h-0 overflow-hidden">
          {/* Sidebar */}
          <nav
            className="sm:w-48 shrink-0 border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2 sm:p-3 overflow-x-auto sm:overflow-y-auto"
            aria-label="Sections"
          >
            <div className="flex sm:flex-col gap-1 min-w-max sm:min-w-0">
              {NAV_ITEMS.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSection(item.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {activeSection === 'overview' && (
              <div className="space-y-5">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-display">
                  U Quiz
                </h3>
                <p>
                  Practice NCERT chapters from Classes 1 to 12, try a sample question right from the home screen, review step-by-step solutions, save quizzes, share them with classmates, and track progress.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Study</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Browse books and chapters, review history, and check attendance.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Practice</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Start custom or chapter quizzes, open saved quizzes, or play Grid Shift.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Social</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      View leaderboards, ask doubts in Chat, and message friends directly.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Settings</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Switch theme, manage preferences, edit username, and send feedback.
                    </p>
                  </div>
                </div>

                <a
                  href="https://uquizzes.vercel.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  <span>https://uquizzes.vercel.app</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {activeSection === 'curriculum' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-display">
                  Subjects & Chapters
                </h3>
                <ul className="space-y-2.5 list-disc list-inside">
                  <li>Pick your class (1–12), subject, and chapter from Curriculum or Quiz Setup.</li>
                  <li>For Classes 9–12, use the search bar to find any chapter across books quickly.</li>
                  <li>Select grammar topics directly inside Hindi and English sections.</li>
                  <li>Start a quiz straight from any selected chapter.</li>
                </ul>
              </div>
            )}

            {activeSection === 'quizzes' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-display">
                  Quizzes
                </h3>
                <div className="space-y-3">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Setup</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Choose a class, subject, chapter, difficulty, question count, and timer—or upload your own notes.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Shortcuts</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Press A–D (or 1–4) to choose an option and Enter to continue.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Results</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Review correct answers and explanations, ask doubts in Chat, export a solution card, or share your scorecard.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'attendance' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-display">
                  Attendance & Rankings
                </h3>
                <ul className="space-y-2.5 list-disc list-inside">
                  <li>Attendance marks automatically when you sign in or complete a quiz.</li>
                  <li>Open History to review past quizzes and score trends.</li>
                  <li>Open Leaderboard to compare scores and streaks with other students.</li>
                </ul>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <Trophy className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Steady daily practice helps build your streak and accuracy.
                  </p>
                </div>
              </div>
            )}

            {activeSection === 'saved_shared' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-display">
                  Saved Quizzes & Sharing
                </h3>
                <ul className="space-y-2.5 list-disc list-inside">
                  <li>Save any finished quiz to retake it later from Saved Quizzes.</li>
                  <li>Generate a share link, code, or QR image so others can take the same quiz.</li>
                  <li>Send quiz reminders via WhatsApp, Telegram, or copy the message with the link to https://uquizzes.vercel.app.</li>
                  <li>Use Join Quiz to open a shared quiz using its code or link.</li>
                </ul>
                {isAdmin && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-emerald-500/30 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Admin: Vault Access</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Under Users in the Admin console, toggle Unlimited Vault to remove or restore the 50-quiz saved vault limit for any individual user.
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeSection === 'grid_game' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-display">
                  Grid Shift
                </h3>
                <ul className="space-y-2.5 list-disc list-inside">
                  <li>Move with arrow keys, WASD, or swipe.</li>
                  <li>Collect coins and gems, open chests, and keep combos going.</li>
                  <li>Defeat enemies from higher levels or use power-ups while watching your hearts.</li>
                </ul>
              </div>
            )}

            {activeSection === 'faqs' && (
              <div className="space-y-3">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-display">
                  FAQ
                </h3>
                <div className="space-y-2.5">
                  {FAQ_ITEMS.map((item) => (
                    <div
                      key={item.q}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1"
                    >
                      <div className="font-semibold text-slate-900 dark:text-white text-sm">
                        {item.q}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {item.a}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeSection === 'troubleshooting' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-display">
                  Troubleshooting
                </h3>
                <div className="space-y-2.5">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Offline or slow connection</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Check your internet connection and retry.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Quiz did not load</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Go back to Quiz Setup and try again, or pick a different topic.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Wrong answer or typo</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Report it under Settings → Feedback so it can be reviewed.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Display glitch</div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Reload the page to restore the screen.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
