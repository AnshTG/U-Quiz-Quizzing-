import React, { useState } from 'react';
import {
  BookOpen,
  ArrowRight,
  GraduationCap,
  Database,
  Flame,
  Lock,
  Compass,
  ScanLine,
  Library,
  Gamepad2,
  Check,
  X
} from 'lucide-react';
import { BrandMark } from './BrandMark';

interface LandingHomeViewProps {
  onTakeToLogin: () => void;
  onOpenAdminAuth: () => void;
  onOpenDocs?: () => void;
  onOpenSeniorSyllabus?: () => void;
  onOpenGame?: () => void;
}

interface SampleQuestion {
  id: string;
  label: string;
  subject: string;
  className: string;
  question: string;
  options: { key: string; text: string }[];
  correctKey: string;
  explanation: string;
}

const SAMPLE_QUESTIONS: SampleQuestion[] = [
  {
    id: 'science',
    label: 'Science',
    subject: 'Class 10 · Science',
    className: 'Electricity',
    question: 'What is the SI unit of electrical resistance?',
    options: [
      { key: 'A', text: 'Ampere (A)' },
      { key: 'B', text: 'Ohm (Ω)' },
      { key: 'C', text: 'Volt (V)' },
      { key: 'D', text: 'Watt (W)' }
    ],
    correctKey: 'B',
    explanation: 'By Ohm’s law (R = V / I), resistance is measured in ohms (Ω), equivalent to one volt per ampere.'
  },
  {
    id: 'maths',
    label: 'Maths',
    subject: 'Class 9 · Maths',
    className: 'Polynomials',
    question: 'What is the degree of the polynomial 4x³ − 2x² + 7x − 1?',
    options: [
      { key: 'A', text: '1' },
      { key: 'B', text: '2' },
      { key: 'C', text: '3' },
      { key: 'D', text: '4' }
    ],
    correctKey: 'C',
    explanation: 'The degree of a polynomial in one variable is the highest power of the variable, which is 3 here.'
  },
  {
    id: 'physics',
    label: 'Physics',
    subject: 'Class 12 · Physics',
    className: 'Electrostatics',
    question: 'Electric field lines around a single positive point charge point:',
    options: [
      { key: 'A', text: 'Radially outward' },
      { key: 'B', text: 'Radially inward' },
      { key: 'C', text: 'In closed loops' },
      { key: 'D', text: 'Parallel to one axis' }
    ],
    correctKey: 'A',
    explanation: 'By convention, electric field lines originate from positive charges and terminate on negative charges.'
  }
];

export const LandingHomeView: React.FC<LandingHomeViewProps> = ({
  onTakeToLogin,
  onOpenAdminAuth,
  onOpenDocs,
  onOpenSeniorSyllabus,
  onOpenGame
}) => {
  const [selectedDivision, setSelectedDivision] = useState<'all' | 'primary' | 'middle' | 'secondary' | 'senior'>('secondary');
  const [sampleIndex, setSampleIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  const activeSample = SAMPLE_QUESTIONS[sampleIndex];
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption === activeSample.correctKey;

  const handleSelectSample = (idx: number) => {
    setSampleIndex(idx);
    setSelectedOption(null);
  };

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
    <div className="min-h-screen max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12 sm:space-y-16">

      {/* HERO — Strong U Quiz Brand + Live Interactive Question Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">

        {/* Left Column: Brand & Primary Value Proposition */}
        <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-7 sm:p-10 lg:p-12">
          <div className="space-y-6">
            {/* Prominent Flat Brand Lockup */}
            <div className="inline-flex items-center gap-3">
              <BrandMark size={44} />
              <div className="leading-none">
                <div className="text-xl sm:text-2xl font-black font-display tracking-tight text-slate-900 dark:text-white">
                  U <span className="text-emerald-600 dark:text-emerald-400">Quiz</span>
                </div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1">
                  uquizzes.vercel.app
                </div>
              </div>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight font-display text-slate-900 dark:text-white leading-[1.06] max-w-xl">
              Master every chapter with{' '}
              <span className="text-emerald-600 dark:text-emerald-400">confidence.</span>
            </h1>

            <p className="text-slate-600 dark:text-slate-300 text-base sm:text-lg leading-relaxed max-w-lg">
              Focused NCERT quizzes for Classes 1 to 12 with clear step-by-step solutions, note scanning, and shareable quiz codes.
            </p>
          </div>

          <div className="pt-8 mt-8 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
            <button
              onClick={onTakeToLogin}
              className="group inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Start Practicing</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </button>

            {onOpenDocs && (
              <button
                onClick={onOpenDocs}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#111722] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Manual</span>
              </button>
            )}

            {onOpenGame && (
              <button
                onClick={onOpenGame}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#111722] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Gamepad2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Grid Shift</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Interactive Sample Question Card */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-6 sm:p-7">
          <div className="space-y-5">
            {/* Subject Switcher Tabs */}
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Try a question
              </span>
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800">
                {SAMPLE_QUESTIONS.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSample(idx)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      sampleIndex === idx
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quiet Unboxed Metadata */}
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
              <span>{activeSample.subject}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{activeSample.className}</span>
            </div>

            {/* Question Stem */}
            <h2 className="text-base sm:text-lg font-bold font-display text-slate-900 dark:text-white leading-snug">
              {activeSample.question}
            </h2>

            {/* Options */}
            <div className="space-y-2">
              {activeSample.options.map((opt) => {
                const chosen = selectedOption === opt.key;
                const rightOption = opt.key === activeSample.correctKey;

                let stateClass =
                  'bg-slate-50 dark:bg-[#07090E] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-emerald-500/60 hover:bg-slate-100 dark:hover:bg-[#111722]';
                if (isAnswered) {
                  if (rightOption) {
                    stateClass =
                      'bg-emerald-500/10 border-emerald-500 text-emerald-800 dark:text-emerald-300';
                  } else if (chosen) {
                    stateClass =
                      'bg-rose-500/10 border-rose-500 text-rose-800 dark:text-rose-300';
                  } else {
                    stateClass =
                      'bg-slate-50 dark:bg-[#07090E] border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500';
                  }
                }

                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSelectedOption(opt.key)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-left text-sm transition-colors cursor-pointer ${stateClass}`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-6 h-6 rounded-md bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {opt.key}
                      </span>
                      <span className="font-medium truncate">{opt.text}</span>
                    </span>
                    {isAnswered && rightOption && (
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                    {isAnswered && chosen && !rightOption && (
                      <X className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Explanation Footer */}
          <div className="pt-4 mt-5 border-t border-slate-200 dark:border-slate-800 min-h-[60px] flex items-center justify-between gap-3">
            {isAnswered ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong className={isCorrect ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                  {isCorrect ? 'Correct.' : 'Not quite.'}
                </strong>{' '}
                {activeSample.explanation}
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select an option to check the solution.
              </p>
            )}
          </div>
        </div>

      </section>

      {/* Quiet Editorial Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 dark:border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="py-5 px-4 sm:px-6">
          <div className="text-2xl font-extrabold font-display tabular-nums text-slate-900 dark:text-white">
            1–12
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            NCERT Classes
          </div>
        </div>
        <div className="py-5 px-4 sm:px-6">
          <div className="text-2xl font-extrabold font-display text-slate-900 dark:text-white">
            Step-by-step
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Clear solutions
          </div>
        </div>
        <div className="py-5 px-4 sm:px-6">
          <div className="text-2xl font-extrabold font-display text-slate-900 dark:text-white">
            PDF &amp; Notes
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Custom quiz builder
          </div>
        </div>
        <div className="py-5 px-4 sm:px-6">
          <div className="text-2xl font-extrabold font-display text-slate-900 dark:text-white">
            QR &amp; Codes
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Share with classmates
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="app-features" className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl sm:text-3xl font-bold font-display text-slate-900 dark:text-white">
            Everything built for study
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 stagger-children">
          <div className="anim-card-hover p-6 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <BookOpen className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">Chapter Quizzes</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Pick any class, subject, and chapters from Classes 1 to 12.
            </p>
          </div>

          <div className="anim-card-hover p-6 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <ScanLine className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">Notes &amp; PDF Quizzes</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Turn photos of notes, PDFs, or pasted text into questions.
            </p>
          </div>

          <div className="anim-card-hover p-6 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <GraduationCap className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">Step-by-Step Solutions</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Clear explanations and formatted equations for every answer.
            </p>
          </div>

          <div className="anim-card-hover p-6 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <img
              src="/chatbot-icon.jpg"
              alt="Study Chat"
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded-md object-cover border border-slate-200 dark:border-slate-700"
            />
            <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">Study Chat</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Ask doubts or message classmates directly.
            </p>
          </div>

          <div className="anim-card-hover p-6 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <Database className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">Saved Quizzes &amp; Codes</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Save tests and share codes with classmates.
            </p>
          </div>

          <div className="anim-card-hover p-6 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-2.5">
            <Flame className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">Streaks &amp; Leaderboard</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Track daily streaks, accuracy, and rankings.
            </p>
          </div>
        </div>
      </section>

      {/* Textbooks Covered */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="text-2xl sm:text-3xl font-bold font-display text-slate-900 dark:text-white">
            Textbooks covered
          </h2>

          <div className="flex flex-wrap gap-1 bg-slate-100 dark:bg-[#0D1117] p-1 rounded-lg border border-slate-200 dark:border-slate-800 self-start">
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

        <div key={selectedDivision} className="grid grid-cols-1 md:grid-cols-2 gap-4 stagger-children">
          {activeCurriculum.map((item, idx) => (
            <div key={idx} className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-1.5">
              <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">{item.name}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {item.books}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Class 9-12 Catalogue */}
      {onOpenSeniorSyllabus && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-xl font-bold font-display text-slate-900 dark:text-white">
              Class 9–12 Catalogue
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Browse chapter lists and textbook links for Classes 9 to 12.
            </p>
          </div>

          <button
            onClick={onOpenSeniorSyllabus}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-emerald-500 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 text-slate-900 dark:text-emerald-400 hover:text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Library className="w-4 h-4" />
            <span>Open Catalogue</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* Branded Closing CTA */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-7 sm:p-10 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <BrandMark size={40} />
            <div className="space-y-1">
              <h3 className="text-2xl font-extrabold font-display text-slate-900 dark:text-white">
                Ready to start with U Quiz?
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 font-mono">
                uquizzes.vercel.app
              </p>
            </div>
          </div>

          <button
            onClick={onTakeToLogin}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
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
