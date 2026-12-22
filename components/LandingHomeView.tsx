import React, { useState } from 'react';
import {
  BookOpen,
  ArrowRight,
  GraduationCap,
  Database,
  Flame,
  Lock,
  Compass,
  LogIn,
  ScanLine,
  Library,
  Gamepad2
} from 'lucide-react';

interface LandingHomeViewProps {
  onTakeToLogin: () => void;
  onOpenAdminAuth: () => void;
  onOpenDocs?: () => void;
  onOpenSeniorSyllabus?: () => void;
  onOpenGame?: () => void;
}

export const LandingHomeView: React.FC<LandingHomeViewProps> = ({
  onTakeToLogin,
  onOpenAdminAuth,
  onOpenDocs,
  onOpenSeniorSyllabus,
  onOpenGame
}) => {
  const [selectedDivision, setSelectedDivision] = useState<'all' | 'primary' | 'middle' | 'secondary' | 'senior'>('secondary');

  const divisions = [
    { id: 'all', label: 'All (1–12)' },
    { id: 'primary', label: '1–5' },
    { id: 'middle', label: '6–8' },
    { id: 'secondary', label: '9–10' },
    { id: 'senior', label: '11–12' },
  ] as const;

  const curriculumHighlights = {
    primary: [
      { name: 'Classes 1–5', books: 'Maths Mela, Joyful Mathematics, Mridang, Santoor, Veena, Shehnai' },
    ],
    middle: [
      { name: 'Class 6', books: 'Curiosity, Ganita Prakash, Exploring Society, Poorvi, Malhar' },
      { name: 'Classes 7–8', books: 'Science, Mathematics, Our Pasts, Resource and Development' }
    ],
    secondary: [
      { name: 'Class 9', books: 'Science, Mathematics, Democratic Politics, India & Contemporary World I' },
      { name: 'Class 10', books: 'Science, Mathematics, Contemporary India II, Economics' }
    ],
    senior: [
      { name: 'Physics (11–12)', books: 'Physics Part I & II' },
      { name: 'Chemistry (11–12)', books: 'Chemistry Part I & II' },
      { name: 'Maths & Biology (11–12)', books: 'Mathematics, Biology' }
    ]
  };

  const activeCurriculum = selectedDivision === 'all'
    ? [...curriculumHighlights.secondary, ...curriculumHighlights.middle, ...curriculumHighlights.senior, ...curriculumHighlights.primary]
    : curriculumHighlights[selectedDivision];

  return (
    <div className="min-h-screen space-y-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

      {/* HERO */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-7 sm:p-12 lg:p-14 shadow-sm dark:shadow-none">
        <div className="max-w-3xl space-y-5">
          <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            NCERT Classes 1–12
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight font-display text-slate-900 dark:text-white leading-[1.1]">
            Practice tests for the{' '}
            <span className="text-emerald-600 dark:text-emerald-400">NCERT Syllabus</span>
          </h1>

          <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl">
            Chapter quizzes, notes scanning, step-by-step solutions, and progress tracking.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={onTakeToLogin}
              className="group flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4 text-slate-950" />
              <span>Sign In</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>

            {onOpenDocs && (
              <button
                onClick={onOpenDocs}
                className="group flex items-center gap-2 px-4 py-3 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Manual</span>
              </button>
            )}

            {onOpenGame && (
              <button
                onClick={onOpenGame}
                className="group flex items-center gap-2 px-4 py-3 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Gamepad2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Grid Shift</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="app-features" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 stagger-children">
        <div className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-2 shadow-sm dark:shadow-none">
          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <BookOpen className="w-4 h-4" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Chapter Quizzes</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Pick any class, subject, and chapters from Classes 1 to 12.
          </p>
        </div>

        <div className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-2 shadow-sm dark:shadow-none">
          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <ScanLine className="w-4 h-4" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Notes &amp; PDF Quizzes</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Turn photos of notes, PDFs, or pasted text into questions.
          </p>
        </div>

        <div className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-2 shadow-sm dark:shadow-none">
          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <GraduationCap className="w-4 h-4" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Step-by-Step Solutions</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Clear explanations and formatted equations for every answer.
          </p>
        </div>

        <div className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-2 shadow-sm dark:shadow-none">
          <img
            src="/chatbot-icon.jpg"
            alt="Study Chat"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-cover border border-emerald-500/40"
          />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Study Chat</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Ask doubts or message classmates directly.
          </p>
        </div>

        <div className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-2 shadow-sm dark:shadow-none">
          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Database className="w-4 h-4" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Saved Quizzes &amp; Codes</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Save tests and share codes with classmates.
          </p>
        </div>

        <div className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-2 shadow-sm dark:shadow-none">
          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Flame className="w-4 h-4" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Streaks &amp; Leaderboard</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Track daily streaks, accuracy, and rankings.
          </p>
        </div>
      </section>

      {/* TEXTBOOKS */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-6 sm:p-8 space-y-5 shadow-sm dark:shadow-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white">
            Textbooks Covered
          </h2>

          <div className="flex flex-wrap gap-1 bg-slate-100 dark:bg-[#07090E] p-1 rounded-lg border border-slate-200 dark:border-slate-800 self-start">
            {divisions.map((div) => (
              <button
                key={div.id}
                onClick={() => setSelectedDivision(div.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selectedDivision === div.id
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                }`}
              >
                {div.label}
              </button>
            ))}
          </div>
        </div>

        <div key={selectedDivision} className="grid grid-cols-1 md:grid-cols-2 gap-3.5 stagger-children">
          {activeCurriculum.map((item, idx) => (
            <div key={idx} className="anim-card-hover p-4 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.name}</h3>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {item.books}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CLASS 9-12 CATALOGUE */}
      {onOpenSeniorSyllabus && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm dark:shadow-none">
          <div className="space-y-1">
            <h3 className="text-xl font-bold font-display text-slate-900 dark:text-white">
              Class 9–12 Catalogue
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Browse chapter lists and textbook links for Classes 9 to 12.
            </p>
          </div>

          <button
            onClick={onOpenSeniorSyllabus}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-emerald-500 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 text-emerald-700 dark:text-emerald-400 hover:text-slate-950 font-bold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Library className="w-4 h-4" />
            <span>Open Catalogue</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* CTA */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-6 sm:p-8 space-y-5 shadow-sm dark:shadow-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h3 className="text-xl sm:text-2xl font-extrabold font-display text-slate-900 dark:text-white">
            Ready to start practicing?
          </h3>

          <button
            onClick={onTakeToLogin}
            className="flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end">
          <button
            onClick={onOpenAdminAuth}
            className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors font-medium cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Admin</span>
          </button>
        </div>
      </section>

    </div>
  );
};
