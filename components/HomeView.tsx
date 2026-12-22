import React, { useState } from 'react';
import { AppState, QuizConfig, QuizResultRecord } from '../types';
import { CLASSES, NCERT_DATA } from '../constants';
import {
  BookOpen,
  ArrowRight,
  ChevronDown,
  Award,
  Flame,
  BookMarked,
  Trophy,
  ScanLine,
  Library,
  Gamepad2
} from 'lucide-react';
import { BrandMark } from './BrandMark';

interface HomeViewProps {
  onStartQuizConfig: (config: QuizConfig) => void;
  onNavigate: (view: AppState) => void;
  onOpenCustomQuiz?: () => void;
  recentHistory: QuizResultRecord[];
}

interface QuickPreset {
  title: string;
  className: string;
  subjectName: string;
  topics: string[];
  strength: 'Easy' | 'Medium' | 'Hard';
  quantity: number;
  tag: string;
  accentText: string;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onStartQuizConfig,
  onNavigate,
  onOpenCustomQuiz,
  recentHistory,
}) => {
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<string>('All');

  const syllabusData = NCERT_DATA;

  const quickPresets: QuickPreset[] = [
    {
      title: 'Class 6 Science: Curiosity',
      className: 'Class 6',
      subjectName: 'Science (Curiosity)',
      topics: ['Chapter 1: The Wonderful World of Science', 'Chapter 2: Diversity in the Living World', 'Chapter 3: Mindful Eating: A Path to a Healthy Body'],
      strength: 'Medium',
      quantity: 10,
      tag: 'NCERT Curiosity',
      accentText: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      title: 'Class 6 Maths: Ganita Prakash',
      className: 'Class 6',
      subjectName: 'Maths (Ganita Prakash)',
      topics: ['Chapter 1: Patterns in Mathematics', 'Chapter 2: Lines and Angles', 'Chapter 3: Number Play'],
      strength: 'Medium',
      quantity: 10,
      tag: 'Ganita Prakash',
      accentText: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      title: 'Class 10 Board Sprint: Science',
      className: 'Class 10',
      subjectName: 'Science',
      topics: ['1: Chemical Reactions and Equations', '5: Life Processes', '9: Light – Reflection and Refraction', '11: Electricity'],
      strength: 'Medium',
      quantity: 10,
      tag: 'Board Prep',
      accentText: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      title: 'Class 12 Physics: Electrostatics & Currents',
      className: 'Class 12',
      subjectName: 'Physics',
      topics: ['Electric Charges and Fields', 'Current Electricity', 'Moving Charges and Magnetism'],
      strength: 'Hard',
      quantity: 10,
      tag: 'Senior Secondary',
      accentText: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      title: 'Class 9 Maths: Polynomials & Geometry',
      className: 'Class 9',
      subjectName: 'Maths',
      topics: ['2: Polynomials', '3: Coordinate Geometry', '6: Lines and Angles', '7: Triangles'],
      strength: 'Medium',
      quantity: 10,
      tag: 'Core Foundations',
      accentText: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      title: 'Class 11 Chemistry: Atom & Thermodynamics',
      className: 'Class 11',
      subjectName: 'Chemistry',
      topics: ['Structure of Atom', 'Chemical Bonding and Molecular Structure', 'Chemical Thermodynamics'],
      strength: 'Hard',
      quantity: 10,
      tag: 'Analytical',
      accentText: 'text-emerald-600 dark:text-emerald-400',
    }
  ];

  const faqs = [
    {
      q: 'Which classes are covered?',
      a: 'Classes 1 to 12 across official NCERT textbooks.'
    },
    {
      q: 'How do notes and PDF quizzes work?',
      a: 'Upload a photo, PDF, or paste text in Custom Quiz to generate questions from it.'
    },
    {
      q: 'Can I mix multiple chapters?',
      a: 'Yes. Select one, several, or all chapters in Quiz Builder.'
    },
    {
      q: 'What do difficulty levels change?',
      a: 'Easy covers basics, Medium covers standard questions, and Hard adds multi-step reasoning.'
    },
    {
      q: 'How do quiz codes work?',
      a: 'Saved quizzes include a share code classmates can enter to take the same test.'
    }
  ];

  const divisions = [
    { id: 'All', label: 'All (1–12)' },
    { id: 'Primary', label: 'Primary (1–5)', classes: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'] },
    { id: 'Middle', label: 'Middle (6–8)', classes: ['Class 6', 'Class 7', 'Class 8'] },
    { id: 'Secondary', label: 'Secondary (9–10)', classes: ['Class 9', 'Class 10'] },
    { id: 'Senior', label: 'Sr. Sec (11–12)', classes: ['Class 11', 'Class 12'] },
  ];

  const filteredClasses = CLASSES.filter(cls => {
    if (selectedDivision === 'All') return true;
    const divObj = divisions.find(d => d.id === selectedDivision);
    return divObj?.classes?.includes(cls);
  });

  const totalQuizzesTaken = recentHistory.length;
  const totalScore = recentHistory.reduce((acc, curr) => acc + curr.score, 0);
  const totalQuestions = recentHistory.reduce((acc, curr) => acc + curr.total, 0);
  const avgAccuracy = totalQuestions > 0 ? Math.round((totalScore / totalQuestions) * 100) : 0;

  return (
    <div className="space-y-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

      {/* Asymmetric Workspace Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">

        {/* Left Hero Copy & Actions (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-7 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2.5">
              <BrandMark size={30} />
              <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                U Quiz &middot; Classes 1–12
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight font-display text-slate-900 dark:text-white leading-[1.08]">
              Practice the{' '}
              <span className="text-emerald-600 dark:text-emerald-400">NCERT Syllabus</span>
            </h1>

            <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-xl">
              Build chapter quizzes, turn notes into tests, and review solutions.
            </p>
          </div>

            {/* Focused Primary & Secondary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => onNavigate(AppState.SETUP)}
                className="group flex items-center gap-2 px-5 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>New Quiz</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                onClick={() => onOpenCustomQuiz ? onOpenCustomQuiz() : onNavigate(AppState.SETUP)}
                className="group flex items-center gap-2 px-5 py-3 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#111722] dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ScanLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400 transition-transform group-hover:scale-110" />
                <span>Notes &amp; PDFs</span>
              </button>

              <button
                onClick={() => onNavigate(AppState.CURRICULUM)}
                className="group flex items-center gap-2 px-4 py-3 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 transition-transform group-hover:scale-110" />
                <span>Curriculum</span>
              </button>
            </div>
        </div>

        {/* Right Quick Links Panel (5 cols) */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-5 sm:p-6 space-y-3.5">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Quick Access
              </span>
            </div>

            <div className="space-y-2.5 stagger-children">
              <button
                id="hero-chat-btn"
                onClick={() => onNavigate(AppState.CHAT)}
                className="group anim-card-hover w-full p-3.5 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src="/chatbot-icon.jpg"
                    alt="Study Chat"
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover border border-emerald-500/40 shrink-0 transition-transform group-hover:scale-105"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Chat</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Study help &amp; direct messages</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>

              <button
                onClick={() => onNavigate(AppState.LEADERBOARD)}
                className="group anim-card-hover w-full p-3.5 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 transition-transform group-hover:scale-105">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Leaderboard</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Rankings &amp; streaks</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>

              <button
                onClick={() => onNavigate(AppState.CURRICULUM)}
                className="group anim-card-hover w-full p-3.5 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 transition-transform group-hover:scale-105">
                    <BookMarked className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Curriculum</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Classes 1–12 chapters</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-emerald-500 dark:group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>

              <button
                onClick={() => onNavigate(AppState.SENIOR_SYLLABUS)}
                className="group anim-card-hover w-full p-3.5 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 transition-transform group-hover:scale-105">
                    <Library className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Class 9–12</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Textbook chapters &amp; PDFs</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>

              <button
                onClick={() => onNavigate(AppState.GAME)}
                className="group anim-card-hover w-full p-3.5 rounded-lg bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 transition-transform group-hover:scale-105">
                    <Gamepad2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Grid Shift</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">4x4 sliding game</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500 group-hover:text-emerald-500 dark:group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            </div>
        </div>
      </section>

      {/* User Performance Metrics Strip (when history exists) */}
      {totalQuizzesTaken > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-5 sm:p-6 shadow-sm dark:shadow-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 text-emerald-600 dark:text-emerald-400">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold font-display text-slate-900 dark:text-white">Your Stats</h3>
              </div>
            </div>
            <button
              onClick={() => onNavigate(AppState.HISTORY)}
              className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 flex items-center gap-1.5 transition-colors self-start sm:self-auto cursor-pointer"
            >
              <span>History ({recentHistory.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 stagger-children">
            <div className="anim-card-hover bg-slate-50 dark:bg-[#07090E] p-4 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">Completed</span>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">{totalQuizzesTaken}</p>
            </div>
            <div className="anim-card-hover bg-slate-50 dark:bg-[#07090E] p-4 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">Accuracy</span>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">{avgAccuracy}%</p>
            </div>
            <div className="anim-card-hover bg-slate-50 dark:bg-[#07090E] p-4 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">Attempted Qs</span>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">{totalQuestions}</p>
            </div>
            <div className="anim-card-hover bg-slate-50 dark:bg-[#07090E] p-4 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">Correct</span>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">{totalScore}</p>
            </div>
          </div>
        </section>
      )}

      {/* Quick Launch Presets */}
      <section className="space-y-5">
        <div>
          <h2 className="text-2xl font-bold font-display text-slate-900 dark:text-white">
            Quick Start
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 stagger-children">
          {quickPresets.map((preset, index) => (
            <div
              key={index}
              className="group anim-card-hover rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] hover:border-slate-300 dark:hover:border-slate-700 p-5 flex flex-col justify-between shadow-sm dark:shadow-none"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className={`font-bold uppercase tracking-wider ${preset.accentText}`}>
                    {preset.tag}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                    {preset.className} &middot; {preset.quantity} Qs
                  </span>
                </div>

                <h3 className="text-base font-bold font-display text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors leading-snug">
                  {preset.title}
                </h3>

                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {preset.topics.join(' · ')}
                </p>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
                  <Flame className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                  <span>{preset.strength}</span>
                </div>

                <button
                  onClick={() => onStartQuizConfig({
                    class: preset.className,
                    subject: preset.subjectName,
                    topics: preset.topics,
                    strength: preset.strength,
                    quantity: preset.quantity,
                  })}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-emerald-500 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 text-emerald-700 dark:text-emerald-400 hover:text-slate-950 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Start</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Grade Explorer */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold font-display text-slate-900 dark:text-white">
              Classes
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-[#0D1117] p-1 rounded-lg border border-slate-200 dark:border-slate-800">
            {divisions.map(div => (
              <button
                key={div.id}
                onClick={() => setSelectedDivision(div.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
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

        <div key={selectedDivision} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 stagger-children">
          {filteredClasses.map((clsName) => {
            const classEntries = syllabusData.filter(d => d.className === clsName);
            const subjects = Array.from(new Set(classEntries.map(d => d.subjectName)));
            const chapterCount = classEntries.length;

            return (
              <div
                key={clsName}
                onClick={() => onNavigate(AppState.SETUP)}
                className="group anim-card-hover p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] hover:border-emerald-500/50 cursor-pointer shadow-sm dark:shadow-none"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="w-8 h-8 rounded-md bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 font-bold font-mono text-xs group-hover:bg-emerald-500 group-hover:text-slate-950 group-hover:border-emerald-400 transition-colors tabular-nums">
                    {clsName.replace('Class ', '')}
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {chapterCount} Chapters
                  </span>
                </div>

                <h4 className="text-sm font-bold font-display text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                  {clsName}
                </h4>

                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                  {subjects.slice(0, 3).join(' · ')}{subjects.length > 3 ? ` +${subjects.length - 3}` : ''}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Dedicated Section: Class 9 to 12 Selected Subjects Catalogue */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm dark:shadow-none">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white">
            Class 9–12 Catalogue
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Chapter lists and textbook links for Classes 9 to 12.
          </p>
        </div>

        <button
          onClick={() => onNavigate(AppState.SENIOR_SYLLABUS)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-emerald-500 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 text-emerald-700 dark:text-emerald-400 hover:text-slate-950 font-bold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Library className="w-4 h-4" />
          <span>Open Catalogue</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* FAQ Accordion */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-6 sm:p-7 space-y-4 shadow-sm dark:shadow-none">
        <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">FAQ</h2>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {faqs.map((faq, idx) => {
            const isOpen = activeFaq === idx;
            return (
              <div key={idx} className="py-3.5">
                <button
                  onClick={() => setActiveFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between text-left group cursor-pointer"
                >
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors pr-4">
                    {faq.q}
                  </span>
                  <div className={`p-1.5 rounded-md border border-slate-200 dark:border-slate-800 transition-transform ${isOpen ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 rotate-180' : 'text-slate-500 dark:text-slate-400'}`}>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </div>
                </button>

                {isOpen && (
                  <p className="anim-accordion-open mt-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed pr-8">
                    {faq.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

    </div>
  );
};
