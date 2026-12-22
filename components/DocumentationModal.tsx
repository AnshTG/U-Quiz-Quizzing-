import React, { useState, useRef, useEffect } from 'react';
import { 
  BookOpen, 
  Sparkles, 
  CalendarCheck, 
  Trophy, 
  X, 
  CheckCircle2, 
  Layers, 
  Flame, 
  QrCode, 
  GraduationCap,
  Lightbulb,
  Award,
  HelpCircle,
  Clock,
  Compass,
  Zap,
  MessageSquare,
  Check,
  Bookmark,
  Share2,
  Brain,
  AlertTriangle,
  Bug,
  Search,
  ChevronDown,
  ChevronUp,
  FileQuestion,
  ShieldAlert,
  WifiOff,
  Filter,
  Gamepad2,
  Coins,
  Gem,
  Heart,
  Shield,
  Sword,
  Bomb,
  Snowflake,
  Magnet,
  Package,
  Bot,
  Crown
} from 'lucide-react';

interface DocumentationModalProps {
  isOpen: boolean;
  onClose: () => void;
  isAdmin?: boolean;
}

type DocSection = 'overview' | 'curriculum' | 'quizzes' | 'attendance' | 'vault_challenges' | 'faqs' | 'errors' | 'grid_game';

export const DocumentationModal: React.FC<DocumentationModalProps> = ({
  isOpen,
  onClose
}) => {
  const [activeSection, setActiveSection] = useState<DocSection>('overview');
  const [faqFilter, setFaqFilter] = useState<string>('all');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);
  const [errorSearchQuery, setErrorSearchQuery] = useState<string>('');
  const [errorCategoryFilter, setErrorCategoryFilter] = useState<string>('all');
  const contentScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && contentScrollRef.current) {
      contentScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeSection, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 dark:bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        
        {/* Header Bar */}
        <div className="p-4 sm:p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/90 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold font-display text-slate-900 dark:text-white truncate">
                  U-Quiz Student & Educator Guide
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-mono font-bold uppercase tracking-wider hidden sm:inline-block">
                  Complete Handbook
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                Everything you need to master NCERT subjects, build daily study streaks, and challenge friends
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
              title="Close Guide"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 overflow-x-auto flex items-center gap-1.5 shrink-0 no-scrollbar">
          <button
            onClick={() => setActiveSection('overview')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeSection === 'overview'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>1. Getting Started</span>
          </button>

          <button
            onClick={() => setActiveSection('curriculum')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeSection === 'curriculum'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>2. NCERT Syllabus (Classes 1–12)</span>
          </button>

          <button
            onClick={() => setActiveSection('quizzes')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeSection === 'quizzes'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>3. Taking Quizzes & Explanations</span>
          </button>

          <button
            onClick={() => setActiveSection('attendance')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeSection === 'attendance'
                ? 'bg-teal-500 text-slate-950 shadow-md shadow-teal-500/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>4. Daily Attendance & Streaks</span>
          </button>

          <button
            onClick={() => setActiveSection('vault_challenges')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeSection === 'vault_challenges'
                ? 'bg-purple-500 text-white shadow-md shadow-purple-500/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>5. Saved Vault & Challenge Codes</span>
          </button>

          <button
            onClick={() => setActiveSection('faqs')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeSection === 'faqs'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>6. Comprehensive FAQs</span>
          </button>

          <button
            onClick={() => setActiveSection('errors')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeSection === 'errors'
                ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>7. Error Catalog & Troubleshooting</span>
          </button>

          <button
            onClick={() => setActiveSection('grid_game')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeSection === 'grid_game'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>8. Grid Shift Game</span>
          </button>
        </div>

        {/* Content Body */}
        <div
          ref={contentScrollRef}
          className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-8 text-slate-700 dark:text-slate-300 text-sm leading-relaxed"
        >
          
          {/* ================= CHAPTER 1: GETTING STARTED ================= */}
          {activeSection === 'overview' && (
            <div className="space-y-6">
              <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 dark:bg-[#111722] border border-emerald-500/25 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider">
                    Chapter 1
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">• Student & Parent Orientation</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display">
                  Welcome to U Quiz: Your NCERT Learning Companion
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  <strong className="text-slate-900 dark:text-white">U Quiz</strong> is an interactive learning and self-assessment workspace built for Indian school students from <strong className="text-emerald-600 dark:text-emerald-400">Class 1 through Class 12</strong> on <span className="font-mono text-emerald-700 dark:text-emerald-400">https://uquizzes.vercel.app</span>. The latest update introduces a flat slate-and-emerald studio layout (defaulting to Dark mode with a quick Light mode toggle), a streamlined top navigation bar organized into <strong>Study</strong>, <strong>Practice</strong>, and <strong>Social</strong> menus, a compact mobile bottom bar, faster quiz loading, and paginated assessment history.
                </p>
              </div>

              {/* 3 Step Quick Start Guide */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>How to Start Practicing in 3 Simple Steps</span>
                </h4>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold text-sm">
                      1
                    </div>
                    <h5 className="text-sm font-bold text-slate-900 dark:text-white">Select Class & Subject</h5>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Choose your grade (Class 1 to 12) and subject from the Home dashboard or Curriculum directory. You can pick specific NCERT chapters or create an all-chapter mix.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-700 dark:text-teal-400 flex items-center justify-center font-bold text-sm">
                      2
                    </div>
                    <h5 className="text-sm font-bold text-slate-900 dark:text-white">Customize Quiz Settings</h5>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Pick how many questions you want (5, 10, 15, or 20) and select your target strength level: <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Foundational</span>, <span className="text-amber-600 dark:text-amber-400 font-semibold">Standard</span>, or <span className="text-rose-600 dark:text-rose-400 font-semibold">Exemplar</span>.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-700 dark:text-purple-400 flex items-center justify-center font-bold text-sm">
                      3
                    </div>
                    <h5 className="text-sm font-bold text-slate-900 dark:text-white">Solve & Learn</h5>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Answer with immediate feedback or standard exam mode. Review step-by-step textbook solutions for every single question to master the underlying concepts.
                    </p>
                  </div>
                </div>
              </div>

              {/* Workspace Navigation, Theme & Arcade */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Floating Navigation Dock, White/Black Theme &amp; Grid Shift Arcade</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <strong className="text-slate-900 dark:text-white block">Notched Floating Dock</strong>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      Switch instantly between Home, NCERT Curriculum, Chats, and the dedicated Settings screen using the bottom bar, or tap the center <strong className="text-emerald-600 dark:text-emerald-400">+</strong> button to launch New Quiz, Study Mentor, Public Room, or Grid Shift.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <strong className="text-slate-900 dark:text-white block">White &amp; Black Theme Switch</strong>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      Toggle cleanly between crisp <strong className="text-slate-900 dark:text-white">White</strong> mode and deep <strong className="text-slate-900 dark:text-white">Black</strong> mode anytime from the top bar, Chats header, or the Settings screen.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <strong className="text-slate-900 dark:text-white block">Permanent Grid Shift Arcade</strong>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      Play Grid Shift anytime—not just while loading—from Home Workspace Modules, the Overview hero, the Footer, the Settings screen, or <span className="font-mono text-emerald-700 dark:text-emerald-400">uquizzes.vercel.app/game</span>.
                    </p>
                  </div>
                </div>
              </div>

              {/* Guest vs Sign In Benefits */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Guest Mode vs. Creating a Free Scholar Account</span>
                </h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                      <span>Guest Mode (No Sign-In Required)</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      You can instantly generate and practice unlimited quizzes right away. Your quiz scores and attendance for the current browser session are saved on your device.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/30 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Signed-In Scholar Account (Recommended)</span>
                    </div>
                    <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                      <li>• Saves up to 10 custom quizzes in your personal Cloud Vault</li>
                      <li>• Synchronizes your daily study streak across phones, tablets & laptops</li>
                      <li>• Displays your public handle and stats on the Scholar Leaderboard (never your email)</li>
                      <li>• Stores full assessment history with on-demand &ldquo;Load More Records&rdquo; pagination</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Effective Study Tips */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800/80 space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                  <span>Pro Tips for Daily Study Success</span>
                </h4>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-400">
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>
                    <span><strong className="text-slate-900 dark:text-slate-200">Daily 10-Minute Habit:</strong> Taking just one 5 or 10-question quiz every day reinforces memory retention by over 80% compared to last-minute cramming.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>
                    <span><strong className="text-slate-900 dark:text-slate-200">Review Before Moving On:</strong> Always read the step-by-step solution for any question you answered incorrectly to understand the formula or concept.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>
                    <span><strong className="text-slate-900 dark:text-slate-200">Progressive Challenge:</strong> Start with <strong className="text-emerald-600 dark:text-emerald-400">Foundational</strong> when learning a new chapter, then advance to <strong className="text-amber-600 dark:text-amber-400">Standard</strong> and <strong className="text-rose-600 dark:text-rose-400">Exemplar</strong>.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>
                    <span><strong className="text-slate-900 dark:text-slate-200">Challenge Study Groups:</strong> Share 6-digit challenge codes with your classmates to make revision fun and collaborative.</span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* ================= CHAPTER 2: NCERT CURRICULUM ================= */}
          {activeSection === 'curriculum' && (
            <div className="space-y-6">
              <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 dark:bg-[#111722] border border-emerald-500/25 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider">
                    Chapter 2
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">• Comprehensive Syllabus Breakdown</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display">
                  Complete NCERT Curriculum Coverage (Classes 1 to 12)
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  Every quiz subject, chapter, and question is mapped directly to the official NCERT textbook guidelines and CBSE curriculum frameworks. For Classes 9–12, the textbook catalogue automatically refreshes on a monthly schedule so newly revised units and chapters stay aligned with your current school syllabus and board examinations.
                </p>
              </div>

              {/* Grade Band Table */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Grade Bands & Subject Specialization</h4>
                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                        <th className="p-3.5">School Wing</th>
                        <th className="p-3.5">Grades</th>
                        <th className="p-3.5">Key Subjects Covered</th>
                        <th className="p-3.5">Learning & Exam Focus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                      <tr>
                        <td className="p-3.5 font-bold text-emerald-700 dark:text-emerald-400">Primary Wing</td>
                        <td className="p-3.5 font-mono">Classes 1, 2, 3, 4, 5</td>
                        <td className="p-3.5">Mathematics, Environmental Studies (EVS), English, Hindi</td>
                        <td className="p-3.5 text-slate-600 dark:text-slate-400">Visual problem solving, everyday arithmetic, nature appreciation, vocabulary and sentence building.</td>
                      </tr>
                      <tr>
                        <td className="p-3.5 font-bold text-teal-700 dark:text-teal-400">Middle School</td>
                        <td className="p-3.5 font-mono">Classes 6, 7, 8</td>
                        <td className="p-3.5">Science, Mathematics, Social Science (History, Civics, Geography), Sanskrit</td>
                        <td className="p-3.5 text-slate-600 dark:text-slate-400">Foundational scientific experiments, basic algebraic equations, geometric constructions, and historical timelines.</td>
                      </tr>
                      <tr>
                        <td className="p-3.5 font-bold text-cyan-700 dark:text-cyan-400">Secondary Wing</td>
                        <td className="p-3.5 font-mono">Classes 9, 10</td>
                        <td className="p-3.5">Science (Physics, Chemistry, Biology), Mathematics, Social Science (Economics, Civics, History, Geography)</td>
                        <td className="p-3.5 text-slate-600 dark:text-slate-400">CBSE 10th Board Exam pattern questions, assertion-reasoning, case-based questions, and numerical derivations.</td>
                      </tr>
                      <tr>
                        <td className="p-3.5 font-bold text-purple-700 dark:text-purple-400">Senior Secondary</td>
                        <td className="p-3.5 font-mono">Classes 11, 12</td>
                        <td className="p-3.5">Physics, Chemistry, Biology, Mathematics, Economics, History, Geography</td>
                        <td className="p-3.5 text-slate-600 dark:text-slate-400">NCERT Exemplar problems, CBSE 12th Board Exam preparation, and foundational concepts for NEET & JEE Main.</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Three Challenge Levels Explained */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Three Quiz Challenge Levels</h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-emerald-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/40">
                        Foundational
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">Level 1</span>
                    </div>
                    <h5 className="text-sm font-bold text-slate-900 dark:text-white pt-1">Core Concepts & Definitions</h5>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Ideal for when you are starting a chapter. Tests direct textbook definitions, key terms, formula recognition, and fundamental facts.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-amber-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/40">
                        Standard
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">Level 2</span>
                    </div>
                    <h5 className="text-sm font-bold text-slate-900 dark:text-white pt-1">Application & Calculations</h5>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Standard school exam level. Involves solving numerical problems, applying multi-step reasoning, and connecting related concepts across chapters.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-rose-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-500/40">
                        Exemplar
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">Level 3</span>
                    </div>
                    <h5 className="text-sm font-bold text-slate-900 dark:text-white pt-1">Higher-Order Thinking</h5>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Based on NCERT Exemplar books, Olympiad questions, and competitive exam foundations. Features complex multi-concept challenges and assertion-reasoning.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= CHAPTER 3: TAKING QUIZZES ================= */}
          {activeSection === 'quizzes' && (
            <div className="space-y-6">
              <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 dark:bg-[#111722] border border-emerald-500/25 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider">
                    Chapter 3
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">• Assessment Mastery & Explanations</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display">
                  Interactive Quizzes & Step-by-Step Explanations
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  Discover how the quiz screen works, how mathematical and scientific formulas are clearly formatted, and how to analyze your results to turn weak areas into strengths.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Smart Question Interface</span>
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">•</span>
                      <span><strong className="text-slate-900 dark:text-slate-200">Question Navigation Bar:</strong> Easily jump between questions, check which ones you have answered, and track remaining time.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">•</span>
                      <span><strong className="text-slate-900 dark:text-slate-200">Instant Solution Mode:</strong> When enabled, you immediately see the explanation after selecting an answer, perfect for self-study and learning.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">•</span>
                      <span><strong className="text-slate-900 dark:text-slate-200">Exam Mode:</strong> Simulates a real timed test where explanations and total scores are revealed upon final submission.</span>
                    </li>
                  </ul>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Brain className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Clear Math & Science Equations</span>
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    All complex equations are formatted cleanly on your screen for maximum readability:
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <li className="flex items-center gap-2">• Fractions, square roots, and powers (e.g. <span className="font-mono text-teal-700 dark:text-teal-300">x = (-b ± √(b² - 4ac)) / 2a</span>)</li>
                    <li className="flex items-center gap-2">• Chemical reactions and balanced equations (e.g. <span className="font-mono text-teal-700 dark:text-teal-300">2H₂ + O₂ → 2H₂O</span>)</li>
                    <li className="flex items-center gap-2">• Physics units, vectors, and trigonometric identities</li>
                  </ul>
                </div>
              </div>

              {/* Scorecard & Review Explanation */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <span>Understanding Your Scorecard & Performance Analytics</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">Accuracy & Percentage</span>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">See your overall score, percentage rank, and accuracy rating out of total attempted questions.</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-xs font-bold text-teal-700 dark:text-teal-400">Pace & Time Spent</span>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">Review total time taken and average seconds spent per question to optimize your speed for school exams.</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-xs font-bold text-amber-700 dark:text-amber-400">Chapter Retake & Save</span>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">Save the quiz directly into your Cloud Vault or instantly retake it to achieve a 100% perfect score.</p>
                  </div>
                </div>
              </div>

              {/* Internet Image Questions & Result Discussion */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#111722] border border-sky-500/25 space-y-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>Internet Image Questions (Optional)</span>
                  </h4>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Enable <strong className="text-slate-900 dark:text-white">Include Internet Image Questions</strong> in Quiz Setup when you want visual questions. U-Quiz locates verified educational reference images online first and writes questions strictly grounded in each image, complete with fullscreen zoom and a direct source link.
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#111722] border border-purple-500/25 space-y-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>Result Question Discussion &amp; Satisfy Toggle</span>
                  </h4>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Under any question&apos;s explanation on the Results page, click <strong className="text-slate-900 dark:text-white">Discuss Question</strong> to review that exact question step by step with context-aware follow-up suggestions. Tap <strong className="text-emerald-700 dark:text-emerald-300">Satisfy</strong> anytime to toggle your doubt status on or off, then press <strong className="text-slate-900 dark:text-white">Back</strong> to return right to your Results scorecard and inspect other questions.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ================= CHAPTER 4: AUTOMATIC ATTENDANCE ================= */}
          {activeSection === 'attendance' && (
            <div className="space-y-6">
              <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 dark:bg-[#111722] border border-teal-500/25 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-700 dark:text-teal-400 font-mono text-xs font-bold uppercase tracking-wider">
                    Chapter 4
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">• Habit Building & Streak Tracking</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display">
                  Automatic Daily Attendance & Study Streaks
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  Building consistent daily study habits is the key to academic excellence. U-Quiz automatically tracks your attendance and maintains your active revision streak without requiring any manual check-in clicks.
                </p>
              </div>

              {/* 3 Pillars of Automated Attendance */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-700 dark:text-teal-400 flex items-center justify-center font-bold">
                    1
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Daily Login Check-In</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Whenever you open U-Quiz and sign in during the day, your daily study session is automatically recognized and recorded in Indian Standard Time (IST).
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-700 dark:text-purple-400 flex items-center justify-center font-bold">
                    2
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Quiz Completion Log</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Completing any assessment automatically updates your study log with the subject practiced, score achieved, and questions answered.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="w-8 h-8 rounded-xl bg-orange-500/20 text-orange-700 dark:text-orange-400 flex items-center justify-center font-bold">
                    3
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Active Streak Flame (🔥)</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Practicing on consecutive calendar days grows your Streak Flame (<span className="text-orange-600 dark:text-orange-400 font-bold">🔥 5d Streak</span>), visible on your profile and leaderboards.
                  </p>
                </div>
              </div>

              {/* Attendance Details */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>How the Attendance Calendar Works</span>
                </h4>
                <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  <li className="flex items-start gap-2">
                    <span className="text-teal-600 dark:text-teal-400 font-bold">•</span>
                    <span><strong className="text-slate-900 dark:text-slate-200">Indian Standard Time (IST) Reset:</strong> A new attendance day begins at 12:00 AM midnight IST. Whether you practice in the morning or evening, your study day is accurately counted.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-teal-600 dark:text-teal-400 font-bold">•</span>
                    <span><strong className="text-slate-900 dark:text-slate-200">Zero-Click Convenience:</strong> You never have to search for a "Mark Present" button. The moment you start learning, your attendance is safely logged.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-teal-600 dark:text-teal-400 font-bold">•</span>
                    <span><strong className="text-slate-900 dark:text-slate-200">Attendance History Inspection:</strong> Click the Calendar / Streak icon in the top navigation bar or inside the Settings screen at any time to view your full history of active study days and total quizzes completed.</span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* ================= CHAPTER 5: VAULT, CHALLENGES & LEADERBOARD ================= */}
          {activeSection === 'vault_challenges' && (
            <div className="space-y-6">
              <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 dark:bg-[#111722] border border-purple-500/25 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-700 dark:text-purple-400 font-mono text-xs font-bold uppercase tracking-wider">
                    Chapter 5
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">• Social Learning & Revision Vault</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display">
                  Quiz Vault, Challenge Codes & Global Leaderboard
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  Explore how to build your personal library of saved practice tests, challenge your classmates with 6-digit codes, and climb the ranks from NCERT Novice to Grandmaster Scholar.
                </p>
              </div>

              {/* 3 Main Sections */}
              <div className="space-y-4">
                
                {/* Cloud Vault */}
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                      <Bookmark className="w-4 h-4" />
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Cloud Quiz Vault (Save Up to 10 Quizzes)
                    </h4>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    When you generate a great quiz or want to save a tricky question set for final exam revision, click <strong className="text-emerald-700 dark:text-emerald-300">&ldquo;Save to Cloud Vault&rdquo;</strong>. Your saved quizzes retain all questions, options, and full step-by-step solutions. You can access up to <strong>10 saved quizzes</strong> anytime from <strong>Practice &rarr; Cloud Vault</strong> or the Settings screen to retake them, send reminder links, or review answers.
                  </p>
                </div>

                {/* 6-Digit Challenge Codes */}
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                      <Share2 className="w-4 h-4" />
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      6-Digit Challenge Codes & Group Study
                    </h4>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Turn revision into a friendly competition! From your Quiz Results or Vault, click <strong className="text-emerald-700 dark:text-emerald-300">"Share Challenge"</strong> to generate a unique 6-digit code (e.g. <span className="font-mono text-emerald-700 dark:text-emerald-400 font-bold">842910</span>) or direct <span className="font-mono text-emerald-700 dark:text-emerald-400">uquizzes.vercel.app</span> link.
                  </p>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                    <strong className="text-slate-900 dark:text-white block">How your friends join:</strong>
                    <span>Classmates simply click <strong className="text-emerald-700 dark:text-emerald-400">"Join Code"</strong> in the top navigation bar or open the <span className="font-mono">uquizzes.vercel.app</span> challenge link to take the exact same test and compare scores.</span>
                  </div>
                </div>

                {/* Scholar Leaderboard & Ranks */}
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                      <Trophy className="w-4 h-4" />
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Global Scholar Leaderboard & Academic Ranks
                    </h4>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Earn Scholar Points by answering questions correctly, finishing assessments, and keeping your daily study streak active. The leaderboard reads exclusively from public profiles showing display name, handle, avatar, and quiz statistics—your email address and private account records remain private. Climb through the Top 5 standings:
                  </p>
                  
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-mono">Tier 1</span>
                      <strong className="text-emerald-700 dark:text-emerald-400 text-xs">NCERT Novice</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-mono">Tier 2</span>
                      <strong className="text-teal-700 dark:text-teal-400 text-xs">Concept Builder</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-mono">Tier 3</span>
                      <strong className="text-purple-700 dark:text-purple-400 text-xs">Master Scholar</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-mono">Tier 4</span>
                      <strong className="text-amber-700 dark:text-amber-400 text-xs">Grandmaster</strong>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* ================= CHAPTER 6: FAQS & STUDY TIPS ================= */}
          {activeSection === 'faqs' && (
            <div className="space-y-6">
              <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 dark:bg-[#111722] border border-emerald-500/25 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider">
                    Chapter 6
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">• Frequently Asked Questions</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display">
                  Everything You Need to Know About U-Quiz
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  Browse quick answers to frequently asked questions about syllabus coverage, custom note quizzes, mathematical notation, attendance streaks, and sharing challenge codes.
                </p>

                {/* FAQ Category Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {[
                    { id: 'all', label: 'All Topics' },
                    { id: 'curriculum', label: 'Curriculum & Books' },
                    { id: 'custom', label: 'Custom Notes & PDF' },
                    { id: 'streaks', label: 'Streaks & Attendance' },
                    { id: 'sharing', label: 'Challenges & QR' },
                    { id: 'tech', label: 'Workspace & Tech' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setFaqFilter(tab.id)}
                      className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        faqFilter === tab.id
                          ? 'bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/20'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* FAQ Accordion List */}
              <div className="space-y-3">
                {[
                  {
                    id: 'faq-1',
                    category: 'curriculum',
                    question: 'Is the question bank strictly mapped to official NCERT textbooks?',
                    answer: 'Yes. Every assessment is grounded directly in official NCERT textbooks from Class 1 through Class 12, reflecting the latest 2026-27 rationalized textbook editions. Terminology, scientific notations, chapter classifications, and sample questions align with CBSE examination blueprints.'
                  },
                  {
                    id: 'faq-2',
                    category: 'custom',
                    question: 'How do I generate a quiz from my own notes, PDFs, or webpages?',
                    answer: 'Open New Quiz and switch to "Custom Source". You can paste revision notes directly, upload a PDF or clear photo of handwritten notes, or paste any article/Wikipedia URL. For webpages, U-Quiz loads a full-page interactive reader preview alongside clean visible text stripped of formatting clutter so questions focus strictly on the real topic.'
                  },
                  {
                    id: 'faq-12',
                    category: 'curriculum',
                    question: 'How do Internet Image Questions and monthly Class 9–12 catalogue updates work?',
                    answer: 'Toggle "Include Internet Image Questions" inside Quiz Setup to include questions built directly around verified educational images found online, with zoomable preview and source links. Separately, the Class 9–12 catalogue checks for updated textbook chapters every month so syllabus lists stay current automatically.'
                  },
                  {
                    id: 'faq-13',
                    category: 'tech',
                    question: 'How does discussing a quiz question from Results work?',
                    answer: 'On the Results page, click "Discuss in Study Chat" beneath any question explanation. Study Chat opens with that exact question loaded and suggests contextual follow-up prompts to clarify tricky steps. You can toggle the "Satisfy" marker on or off for each question, press Restart anytime to reset and regenerate the walkthrough, and click Back to return straight to your Results page.'
                  },
                  {
                    id: 'faq-14',
                    category: 'tech',
                    question: 'How does the floating navigation dock and Back button work?',
                    answer: 'The bottom notched floating dock lets you switch between Home, NCERT Curriculum, Chats, and the dedicated Settings screen (with theme, haptics, handle management, shortcuts, and account controls), while the circular emerald + button opens New Quiz, Study Mentor, Public Study Room, or Grid Shift Arcade. Whenever you navigate between views, the Back button returns you directly to the exact screen you visited before (including an active Results scorecard).'
                  },
                  {
                    id: 'faq-15',
                    category: 'tech',
                    question: 'How is the Chats workspace organized?',
                    answer: 'Opening Chats launches a streamlined messaging workspace with your @username badge, a White/Black theme switch, and an expandable @username search bar. Segmented tabs filter between All, Direct, Unread, and AI Tutor chats—showing Public Study Room, NCERT Study Mentor, and classmate threads together—plus a quick floating Study Mentor shortcut icon and the center + launcher.'
                  },
                  {
                    id: 'faq-16',
                    category: 'tech',
                    question: 'How do I switch between White and Black themes?',
                    answer: 'Use the compact White / Black theme switch located in the top navigation bar, inside the Chats header, or on the dedicated Settings screen. Your theme preference is saved automatically in your browser.'
                  },
                  {
                    id: 'faq-3',
                    category: 'tech',
                    question: 'Why do formulas, fractions, and chemical reactions look so clean?',
                    answer: 'U-Quiz integrates KaTeX, the premier high-performance mathematical typesetting library. Formulas, superscripts, subscripts, fractions, algebraic equations, calculus integrals, and balanced chemical reactions are rendered dynamically with typographic clarity across desktop and mobile devices.'
                  },
                  {
                    id: 'faq-4',
                    category: 'curriculum',
                    question: 'What are the three difficulty levels: Foundational, Standard, and Exemplar?',
                    answer: 'Foundational (Level 1) focuses on direct factual recall, definitions, and basic formula identification. Standard (Level 2) represents standard school term exam questions requiring multi-step numerical calculation and concept application. Exemplar (Level 3) is based on NCERT Exemplar problems, featuring higher-order thinking (HOTS), assertion-reasoning, and Olympiad/foundation level problems.'
                  },
                  {
                    id: 'faq-5',
                    category: 'streaks',
                    question: 'How does daily attendance and study streak tracking work?',
                    answer: 'Attendance is automatically marked as "Present" the moment you begin taking a quiz or revision test. Daily streaks follow Indian Standard Time (IST, UTC+5:30) with midnight (12:00 AM) cutoff. Practicing on consecutive calendar days increments your Streak Flame (🔥). Multiple quizzes taken on the same day add to your total score and XP, but advance your streak once per day.'
                  },
                  {
                    id: 'faq-6',
                    category: 'sharing',
                    question: 'How do I challenge my friends or students with a 6-digit code or QR code?',
                    answer: 'After completing any quiz or opening a test in your Quiz Vault, click "Share Challenge". U-Quiz generates a unique 6-digit code (e.g. 748291), a shareable uquizzes.vercel.app link, and a downloadable QR code. Your classmates can simply click "Join Code" in the top bar or scan the QR code to take the exact same test and compare their score against yours.'
                  },
                  {
                    id: 'faq-7',
                    category: 'custom',
                    question: 'Can I upload pictures of handwritten notes or study sheets?',
                    answer: 'Yes! You can upload clear, legible photos (PNG, JPEG, WebP) of handwritten notes or printed classroom handouts. For best results, ensure the photo is well-lit and oriented upright. If handwriting is difficult to read, you can also copy and paste the text directly into the "Paste Notes" tab.'
                  },
                  {
                    id: 'faq-8',
                    category: 'curriculum',
                    question: 'Can I select multiple chapters or create an all-chapter mock exam?',
                    answer: 'Yes! In the Custom Quiz Configurator, you can toggle between selecting individual chapters (multi-select any combination you want) or checking "Select All Chapters" to generate a full-length cumulative term examination.'
                  },
                  {
                    id: 'faq-9',
                    category: 'tech',
                    question: 'Will I lose my progress if my internet connection briefly drops?',
                    answer: 'No! Once a quiz has loaded into your browser, all questions, timer controls, and option selections operate fully in client memory. You can complete your test uninterrupted. When your connection reconnects, your results and attendance will automatically sync to your cloud profile.'
                  },
                  {
                    id: 'faq-10',
                    category: 'sharing',
                    question: 'How many quizzes can I save in my Cloud Quiz Vault?',
                    answer: 'Every signed-in account can store up to 10 complete quizzes in the Cloud Vault, including all questions, correct answers, and step-by-step textbook explanations. Delete an older saved quiz anytime to free a slot, or retake any saved quiz offline.'
                  },
                  {
                    id: 'faq-11',
                    category: 'tech',
                    question: 'Where can I play the Grid Shift game anytime?',
                    answer: 'Grid Shift is permanently playable anytime from the Home Dashboard Workspace Modules, the Overview Hero ("Play Grid Shift"), the Footer, the Settings screen, or directly at https://uquizzes.vercel.app/game—as well as while quizzes load. Tap adjacent tiles, swipe, or press Arrow/WASD keys to dodge flanking Bots and ZAP laser lanes, defeat Sector Bosses, and unlock permanent upgrades. See Chapter 8 for full rules.'
                  }
                ]
                  .filter(faq => faqFilter === 'all' || faq.category === faqFilter)
                  .map(faq => {
                    const isExpanded = expandedFaqId === faq.id;
                    return (
                      <div
                        key={faq.id}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden transition-colors"
                      >
                        <button
                          onClick={() => setExpandedFaqId(isExpanded ? null : faq.id)}
                          className="w-full flex items-center justify-between gap-4 p-4 sm:p-5 text-left hover:bg-slate-100 dark:hover:bg-slate-900/60 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-mono text-xs flex items-center justify-center shrink-0">
                              Q
                            </span>
                            <span className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                              {faq.question}
                            </span>
                          </div>
                          <div className="p-1 rounded-lg bg-slate-200 dark:bg-slate-900 text-slate-600 dark:text-slate-400 shrink-0">
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </div>
                        </button>
                        {isExpanded && (
                          <div className="px-5 pb-5 pt-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed border-t border-slate-200 dark:border-slate-900 bg-white dark:bg-slate-900/30">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* ================= CHAPTER 7: ERROR CATALOG & TROUBLESHOOTING ================= */}
          {activeSection === 'errors' && (
            <div className="space-y-6">
              <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 dark:bg-[#111722] border border-rose-500/25 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-700 dark:text-rose-400 font-mono text-xs font-bold uppercase tracking-wider">
                    Chapter 7
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">• Technical Diagnostics & Solutions</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display">
                  Error Code Directory & Instant Troubleshooting
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  Encountered an issue while uploading notes, taking an exam, or joining a challenge code? Search our error database below to find the exact root cause and step-by-step resolution.
                </p>

                {/* Search & Category Filter Bar */}
                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={errorSearchQuery}
                      onChange={(e) => setErrorSearchQuery(e.target.value)}
                      placeholder="Search error code (e.g. ERR_EMPTY_FILE, 10MB, QR, Streak)..."
                      className="w-full pl-9 pr-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-rose-500 transition-colors"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                    {[
                      { id: 'all', label: 'All Errors' },
                      { id: 'upload', label: 'Upload & OCR' },
                      { id: 'network', label: 'Network & Cloud' },
                      { id: 'challenge', label: 'Challenge Codes' },
                      { id: 'auth', label: 'Auth & Streaks' }
                    ].map(cat => (
                      <button
                        key={cat.id}
                        onClick={() => setErrorCategoryFilter(cat.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                          errorCategoryFilter === cat.id
                            ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/20'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Error Cards Grid */}
              <div className="space-y-4">
                {[
                  {
                    code: 'ERR_EMPTY_FILE',
                    category: 'upload',
                    severity: 'High',
                    title: 'Empty File or Non-Text Scan Detected',
                    symptom: 'Upload fails immediately with "Uploaded file appears to be empty or corrupted".',
                    rootCause: 'The selected PDF contains 0 readable pages, is password protected, or is a 0-byte file.',
                    solution: [
                      'Verify that the PDF opens normally in your browser or Adobe Reader.',
                      'If the PDF is password-protected, remove the password before uploading.',
                      'If the file is an unsearchable photocopy, switch to the "Paste Notes" tab and paste the text directly.'
                    ]
                  },
                  {
                    code: 'ERR_FILE_TOO_LARGE',
                    category: 'upload',
                    severity: 'Medium',
                    title: 'File Size Exceeds 10MB Limit',
                    symptom: 'Upload dialog rejects file with "File size exceeds 10MB limit".',
                    rootCause: 'High-resolution full-book scans often exceed the 10MB browser memory threshold.',
                    solution: [
                      'Extract only the specific chapter pages (1 to 10 pages) rather than the whole 300-page textbook.',
                      'Compress the PDF using any free PDF compressor tool before uploading.',
                      'Alternatively, take a clear photo of just the chapter summary pages.'
                    ]
                  },
                  {
                    code: 'ERR_UNSUPPORTED_FORMAT',
                    category: 'upload',
                    severity: 'Medium',
                    title: 'Unsupported File Extension',
                    symptom: 'Upload error: "Unsupported file type. Please upload PDF, PNG, JPG, or WebP".',
                    rootCause: 'Uploaded file is a Word document (.docx), PowerPoint (.pptx), rich text (.rtf), or compressed archive (.zip).',
                    solution: [
                      'Export or Save As PDF from Microsoft Word or Google Docs before uploading.',
                      'Or copy all text from the document and paste directly into the "Paste Notes" tab.'
                    ]
                  },
                  {
                    code: 'ERR_CHALLENGE_NOT_FOUND',
                    category: 'challenge',
                    severity: 'Medium',
                    title: 'Invalid or Expired Challenge Code',
                    symptom: 'Joining with a 6-digit code displays "Challenge not found or has expired".',
                    rootCause: 'The 6-digit code was mistyped, or the creator has deleted the quiz from their Vault.',
                    solution: [
                      'Check the 6 digits carefully (e.g. ensure 0 is not typed as letter O, or 1 as letter l).',
                      'Ask the host/educator to open their Quiz Vault and verify the active 6-digit code.',
                      'Scan the host\'s shared QR code directly using your mobile phone camera for instant joining.'
                    ]
                  },
                  {
                    code: 'ERR_ENGINE_RATE_LIMIT',
                    category: 'network',
                    severity: 'Medium',
                    title: 'Assessment Generator Busy or Timed Out',
                    symptom: 'Generation pauses or displays "Service is experiencing temporary high demand" or "Request timed out".',
                    rootCause: 'Heavy demand spikes during peak revision hours or slow upstream responses on large question sets.',
                    solution: [
                      'U-Quiz now automatically routes requests to backup capacity, splits larger quizzes (15+ questions) into parallel batches, and fetches verified diagram questions concurrently so quizzes complete faster.',
                      'Wait a few seconds and retry—temporary capacity errors recover automatically on the next attempt.',
                      'You can also paste a bare webpage link directly inside the Notes tab to auto-extract study material, and formula symbols plus answer choices are automatically cleaned before display.'
                    ]
                  },
                  {
                    code: 'ERR_NETWORK_OFFLINE',
                    category: 'network',
                    severity: 'High',
                    title: 'Network Disconnected During Quiz',
                    symptom: 'Internet icon displays offline indicator or toast shows "Connection lost".',
                    rootCause: 'Local Wi-Fi or mobile data drop.',
                    solution: [
                      'DO NOT CLOSE OR REFRESH YOUR BROWSER TAB! The current quiz is entirely preserved in browser memory.',
                      'Continue answering all questions normally.',
                      'When your device reconnects to Wi-Fi/4G/5G, click "Submit Assessment" to automatically sync results.'
                    ]
                  },
                  {
                    code: 'ERR_AUTH_POPUP_BLOCKED',
                    category: 'auth',
                    severity: 'Medium',
                    title: 'Google Sign-In Popup Blocked',
                    symptom: 'Clicking "Sign In with Google" produces no popup window or flashes briefly.',
                    rootCause: 'Browser popup blocker, incognito mode third-party cookie restrictions, or iframe sandbox policy.',
                    solution: [
                      'Look at your browser URL bar for a "Pop-up blocked" icon and click "Always allow popups for this site".',
                      'If viewing inside an embedded preview iframe, click the "Open in new window" button at the top right.',
                      'Ensure third-party cookies are not strictly blocked for accounts.google.com.'
                    ]
                  },
                  {
                    code: 'ERR_STREAK_DESYNC_TIMEZONE',
                    category: 'auth',
                    severity: 'Low',
                    title: 'Streak Flame (🔥) Not Increasing on Same Day',
                    symptom: 'Taking a 2nd or 3rd test today does not increase the streak number.',
                    rootCause: 'Streaks only advance once per calendar day (12:00 AM Midnight IST cutoff).',
                    solution: [
                      'This is expected behavior! Multiple tests taken on the same calendar day reinforce your mastery and add Scholar Points to the Leaderboard.',
                      'To advance your streak from e.g. 5 days to 6 days, take your next quiz on the following calendar day.'
                    ]
                  },
                  {
                    code: 'ERR_KATEX_RENDER_FALLBACK',
                    category: 'network',
                    severity: 'Low',
                    title: 'Mathematical Formula Displaying as Raw Code',
                    symptom: 'An equation appears as raw LaTeX text (e.g. \\frac{a}{b}) rather than formatted graphics.',
                    rootCause: 'Unescaped backslashes in generated questions or complex non-standard chemical structures.',
                    solution: [
                      'U-Quiz features an automatic fail-safe parser: if KaTeX encounters an unrecognized macro, it immediately displays the readable unicode equivalent.',
                      'The question remains 100% solvable without any missing terms.'
                    ]
                  },
                  {
                    code: 'ERR_BLANK_NOTES_INPUT',
                    category: 'upload',
                    severity: 'Medium',
                    title: 'Blank or Insufficient Notes Input',
                    symptom: 'Generator reports "Please provide at least 20 words of notes to generate a quiz".',
                    rootCause: 'The input textbox contained only a few words, which is insufficient to formulate multi-question exams.',
                    solution: [
                      'Provide at least 2-3 paragraphs or 50+ words of textbook notes, summaries, or key formulas.',
                      'Include key terms, definitions, and concepts you want to be tested on.'
                    ]
                  }
                ]
                  .filter(err => {
                    const matchesCat = errorCategoryFilter === 'all' || err.category === errorCategoryFilter;
                    const query = errorSearchQuery.trim().toLowerCase();
                    if (!query) return matchesCat;
                    const matchesSearch = 
                      err.code.toLowerCase().includes(query) ||
                      err.title.toLowerCase().includes(query) ||
                      err.symptom.toLowerCase().includes(query) ||
                      err.rootCause.toLowerCase().includes(query) ||
                      err.solution.some(s => s.toLowerCase().includes(query));
                    return matchesCat && matchesSearch;
                  })
                  .map(err => (
                    <div
                      key={err.code}
                      className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className={`p-2 rounded-xl flex items-center justify-center ${
                            err.severity === 'High'
                              ? 'bg-rose-500/20 text-rose-700 dark:text-rose-400'
                              : err.severity === 'Medium'
                              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-400'
                              : 'bg-teal-500/20 text-teal-700 dark:text-teal-400'
                          }`}>
                            <AlertTriangle className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                                {err.code}
                              </span>
                              <span className={`px-2 py-0.2 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider ${
                                err.severity === 'High'
                                  ? 'bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-500/30'
                                  : err.severity === 'Medium'
                                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                                  : 'bg-teal-500/20 text-teal-700 dark:text-teal-400 border border-teal-500/30'
                              }`}>
                                {err.severity} Impact
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {err.title}
                            </h4>
                          </div>
                        </div>

                        <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-400 capitalize">
                          {err.category}
                        </span>
                      </div>

                      {/* Symptom & Cause */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/60 space-y-1">
                          <strong className="text-rose-700 dark:text-rose-400 block font-semibold">Observed Symptom:</strong>
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{err.symptom}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/60 space-y-1">
                          <strong className="text-amber-700 dark:text-amber-400 block font-semibold">Underlying Root Cause:</strong>
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{err.rootCause}</p>
                        </div>
                      </div>

                      {/* Solutions */}
                      <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-500/20 space-y-1.5 text-xs">
                        <strong className="text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Recommended Resolution Steps:</span>
                        </strong>
                        <ul className="space-y-1 text-slate-700 dark:text-slate-300 pl-5 list-disc">
                          {err.solution.map((step, sIdx) => (
                            <li key={sIdx} className="leading-relaxed">
                              {step}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
            </div>
          )}

          {/* ================= CHAPTER 8: GRID SHIFT GAME MANUAL ================= */}
          {activeSection === 'grid_game' && (
            <div className="space-y-6">
              <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 dark:bg-[#111722] border border-emerald-500/25 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-mono text-xs font-bold uppercase tracking-wider">
                    Chapter 8
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">&middot; Permanent Arcade &amp; Loading Mini-Game Guide</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display">
                  Grid Shift: Complete Game Manual
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  Play <strong className="text-slate-900 dark:text-white">Grid Shift</strong> anytime from the Home Dashboard Workspace Modules, the Overview Hero, the Footer, the Settings screen, or <span className="font-mono text-emerald-700 dark:text-emerald-400">https://uquizzes.vercel.app/game</span>—as well as while your quizzes generate. Every wave changes the arena rules, spawns new hazards, and offers permanent upgrades so no two runs feel the same.
                </p>
              </div>

              {/* Controls & Board Sliding */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Controls (Desktop &amp; Mobile)</span>
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">&bull;</span>
                      <span><strong className="text-slate-900 dark:text-slate-200">Click or Tap:</strong> Tap any highlighted adjacent tile to move your Core there.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">&bull;</span>
                      <span><strong className="text-slate-900 dark:text-slate-200">Touch Swipe:</strong> Swipe up, down, left, or right directly on the 4&times;4 board (touch-locked so the screen stays still).</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">&bull;</span>
                      <span><strong className="text-slate-900 dark:text-slate-200">Keyboard:</strong> Use <span className="font-mono text-emerald-700 dark:text-emerald-300">Arrow Keys</span> or <span className="font-mono text-emerald-700 dark:text-emerald-300">WASD</span> to move, and press <span className="font-mono text-emerald-700 dark:text-emerald-300">R</span> to restart after a run ends.</span>
                    </li>
                  </ul>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Compass className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                    <span>How Board Sliding Works</span>
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Whenever you step onto an adjacent tile, every tile directly behind your old position slides forward one square into the gap you left behind, and a fresh tile enters from the opposite edge.
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Use sliding intentionally to pull a <strong className="text-orange-700 dark:text-orange-300">Volt Bomb</strong> next to a cluster of Bots, drag <strong className="text-emerald-700 dark:text-emerald-300">Blades</strong> within reach, or line up Coins before grabbing a <strong className="text-indigo-700 dark:text-indigo-300">Magnet</strong>.
                  </p>
                </div>
              </div>

              {/* Complete Tile Guide */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Tile &amp; Hazard Reference</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="flex items-center gap-2 font-bold text-amber-700 dark:text-amber-300">
                      <Coins className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>Coins &amp; Prism Gems</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">Score points and build your Combo multiplier (up to &times;8). Gems instantly bump Combo by +1.</p>
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-300">
                      <Heart className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Heal &amp; Shield Cells</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">Heal restores HP (full-HP heals turn into bonus points). Shield absorbs incoming impact before HP is touched.</p>
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="flex items-center gap-2 font-bold text-amber-700 dark:text-amber-400">
                      <Sword className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>Blade (+ATK)</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">Stacks attack strength. Stepping onto a Bot when your ATK &ge; Bot HP defeats it with zero damage taken.</p>
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="flex items-center gap-2 font-bold text-orange-700 dark:text-orange-300">
                      <Bomb className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                      <span>Volt Bomb</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">Detonates a cross (+) blast (or full 3&times;3 with Wide Blast), destroying nearby Bots and triggering chain blasts on other Bombs.</p>
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="flex items-center gap-2 font-bold text-cyan-700 dark:text-cyan-300">
                      <Snowflake className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                      <span>Cryo Crystal</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">Freezes all Fuse Bot countdowns, Boss Rage, and flanking ambushes for several turns while halving active enemy HP.</p>
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="flex items-center gap-2 font-bold text-indigo-700 dark:text-indigo-300">
                      <Magnet className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      <span>Magnet, Crate &amp; Warp</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">Magnet sweeps Coins, Gems, Shield, and Heal cells. Crates drop high-value loot (with a small shock trap chance); Warp jumps across the grid and damages adjacent threats by -2.</p>
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="flex items-center gap-2 font-bold text-rose-700 dark:text-rose-300">
                      <Bot className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                      <span>Bots, Ambushes &amp; ZAP Lasers</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">Fuse Bots explode across the board at 0, and standing next to 2+ unfrozen Bots (or beside a Boss) triggers a Flanking Ambush. Watch dashed red <span className="font-mono text-rose-600 dark:text-rose-400">ZAP</span> lanes from Wave 1 onward!</p>
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1 sm:col-span-2">
                    <div className="flex items-center gap-2 font-bold text-amber-700 dark:text-amber-300">
                      <Crown className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>Sector Boss Lock &amp; Wave Progression</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">A high-HP Sector Boss enters late in each wave, locking the exit until defeated and gaining +1 Rage HP (plus triggering ZAP lanes) every 3 moves. Defeating the Boss clears the Wave with bonus points, rotates the Wave Mutator, and grants 1 of 3 permanent upgrades.</p>
                  </div>
                </div>
              </div>

              {/* Wave Mutators & Upgrades Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Flame className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                    <span>6 Rotating Wave Mutators</span>
                  </h4>
                  <ul className="space-y-1.5 text-slate-600 dark:text-slate-400">
                    <li><strong className="text-emerald-700 dark:text-emerald-400">Open Sector:</strong> Balanced tactical mix of loot and bots.</li>
                    <li><strong className="text-amber-700 dark:text-amber-400">Overcharge Surge:</strong> More Gems &amp; Bombs; blasts drop Coins.</li>
                    <li><strong className="text-rose-700 dark:text-rose-400">Crossfire Grid:</strong> Frequent telegraphed laser rows and columns.</li>
                    <li><strong className="text-cyan-700 dark:text-cyan-400">Cryo Vault:</strong> Tougher armored bots worth +50% score with extra Freeze drops.</li>
                    <li><strong className="text-orange-700 dark:text-orange-400">Countdown Rush:</strong> Rapid Fuse Bots with high defusal rewards.</li>
                    <li><strong className="text-emerald-700 dark:text-emerald-300">Treasure Vault:</strong> High Crate, Magnet, and Coin spawn rates.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                    <span>8 Draftable Run Upgrades</span>
                  </h4>
                  <ul className="space-y-1.5 text-slate-600 dark:text-slate-400">
                    <li><strong className="text-slate-900 dark:text-slate-200">Hull Plating &amp; Kinetic Barrier:</strong> Expand Max HP and refresh Shield every wave.</li>
                    <li><strong className="text-slate-900 dark:text-slate-200">Wide Blast:</strong> Upgrades Volt Bombs from cross (+) to a full 3&times;3 explosion.</li>
                    <li><strong className="text-slate-900 dark:text-slate-200">Energy Drain:</strong> Defeating any Bot restores +1 HP (or Shield if full).</li>
                    <li><strong className="text-slate-900 dark:text-slate-200">Blade Temper &amp; Deep Freeze:</strong> Stronger Blade pickups and longer Cryo freezes.</li>
                    <li><strong className="text-slate-900 dark:text-slate-200">Diagonal Step &amp; Combo Boost:</strong> Unlock 8-direction movement and +40% loot points.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer Bar */}
        <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/90 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>U-Quiz Student Guide • Ready for Learning</span>
          </div>
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition-all cursor-pointer shadow-md shadow-emerald-500/20 active:scale-95"
          >
            Start Practicing
          </button>
        </div>

      </div>
    </div>
  );
};
