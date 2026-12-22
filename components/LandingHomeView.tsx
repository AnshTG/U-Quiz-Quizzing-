import React, { useState } from 'react';
import {
  BookOpen,
  ArrowRight,
  GraduationCap,
  CheckCircle2,
  Database,
  Flame,
  MessageSquare,
  Layers,
  Lock,
  Compass,
  Calculator,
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
    { id: 'all', label: 'All Classes (1–12)' },
    { id: 'primary', label: 'Primary (1–5)' },
    { id: 'middle', label: 'Middle (6–8)' },
    { id: 'secondary', label: 'Secondary (9–10)' },
    { id: 'senior', label: 'Sr. Secondary (11–12)' },
  ] as const;

  const curriculumHighlights = {
    primary: [
      { name: 'Class 1 to 5 Foundational Learning', books: 'Maths Mela, Joyful Mathematics, Mridang, Santoor, Veena, Shehnai', focus: 'Arithmetic, phonics, environmental curiosity, and sensory recognition.' },
    ],
    middle: [
      { name: 'Class 6 New Curricula (2025–26)', books: 'Curiosity (Science), Ganita Prakash (Maths), Exploring Society (Social Science), Poorvi & Malhar', focus: 'Inquiry-based experimentation, mathematical patterns, physical geography, and language skills.' },
      { name: 'Class 7 & 8 Intermediate STEM', books: 'Science, Mathematics, Our Pasts, Resource and Development', focus: 'Scientific method, algebraic expressions, rational numbers, and constitutional awareness.' }
    ],
    secondary: [
      { name: 'Class 9 Board Foundations', books: 'Science, Mathematics, Democratic Politics, India & Contemporary World I', focus: 'Motion, Gravitation, Matter, Polynomials, Coordinate Geometry, and modern history.' },
      { name: 'Class 10 CBSE Board Sprint', books: 'Science, Mathematics, Contemporary India II, Economics', focus: 'Chemical Reactions, Life Processes, Electricity, Light, Quadratic Equations, Trigonometry, and Statistics.' }
    ],
    senior: [
      { name: 'Class 11 & 12 Physics', books: 'Physics Part I & II (NCERT)', focus: 'Thermodynamics, Waves, Electrostatics, Magnetism, Optics, and Modern Physics.' },
      { name: 'Class 11 & 12 Chemistry', books: 'Chemistry Part I & II (NCERT)', focus: 'Atomic Structure, Chemical Bonding, Equilibrium, Organic Synthesis, and Biomolecules.' },
      { name: 'Class 11 & 12 Mathematics & Biology', books: 'Mathematics, Biology (NCERT)', focus: 'Calculus, Vectors, Probability, Genetics, Ecology, and Human Physiology.' }
    ]
  };

  const activeCurriculum = selectedDivision === 'all'
    ? [...curriculumHighlights.secondary, ...curriculumHighlights.middle, ...curriculumHighlights.senior, ...curriculumHighlights.primary]
    : curriculumHighlights[selectedDivision];

  return (
    <div className="min-h-screen space-y-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

      {/* HERO SECTION */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-7 sm:p-12 lg:p-14 shadow-sm dark:shadow-none">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-5">
            <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
              Official NCERT Curriculum &middot; Classes 1 to 12
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight font-display text-slate-900 dark:text-white leading-[1.1]">
              Precision Practice for the{' '}
              <span className="text-emerald-600 dark:text-emerald-400">NCERT Syllabus</span>
            </h1>

            <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl">
              <strong className="text-slate-900 dark:text-white font-semibold">U Quiz</strong> is a structured CBSE academic assessment platform with syllabus-aligned practice tests, OCR diagram extraction from handwritten notes, KaTeX math rendering, and a 10-quiz Cloud Vault.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={onTakeToLogin}
                className="group flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4 text-slate-950" />
                <span>Sign In to Workspace</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>

              <a
                href="#app-features"
                className="group flex items-center gap-2 px-5 py-3 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#111722] dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-200 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 transition-transform group-hover:scale-110" />
                <span>Platform Capabilities</span>
              </a>

              {onOpenDocs && (
                <button
                  onClick={onOpenDocs}
                  className="group flex items-center gap-2 px-4 py-3 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400 transition-transform group-hover:rotate-12" />
                  <span>Student Guide</span>
                </button>
              )}

              {onOpenGame && (
                <button
                  onClick={onOpenGame}
                  className="group flex items-center gap-2 px-4 py-3 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Gamepad2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 transition-transform group-hover:scale-110" />
                  <span>Play Grid Shift</span>
                </button>
              )}
            </div>

            <div className="pt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400 font-mono border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>100% NCERT Grounded</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>OCR Text + Vector Diagrams</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>10-Quiz Cloud Vault</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Daily Streak Tracker</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#07090E] p-5 space-y-4">
            <div className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 pb-2.5">
              System Architecture
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Curriculum Scope</span>
                <span className="font-mono text-slate-900 dark:text-white font-semibold tabular-nums">Classes 1–12</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Formula Engine</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">KaTeX + mhchem</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Note Scanner</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">Text + SVG Crop</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Cloud Storage</span>
                <span className="font-mono text-slate-900 dark:text-white font-semibold tabular-nums">10 Saved Quizzes</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CORE PILLARS */}
      <section id="app-features" className="space-y-6">
        <div className="max-w-3xl space-y-2">
          <div className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
            Platform Capabilities
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-slate-900 dark:text-white">
            Engineered for Rigorous NCERT Learning
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            Built to replace passive reading with active recall, diagram inspection, and textbook-verified concept checks.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 stagger-children">
          <div className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 space-y-3 flex flex-col justify-between shadow-sm dark:shadow-none">
            <div className="space-y-2.5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <BookOpen className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">Authentic NCERT Alignment</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Aligned with official CBSE NCERT publications including <em>Curiosity</em>, <em>Ganita Prakash</em>, and <em>Exploring Society</em>.
              </p>
            </div>
            <div className="pt-2 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-medium">
              Classes 1–12 &middot; NCF-SE Updated
            </div>
          </div>

          <div className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 space-y-3 flex flex-col justify-between shadow-sm dark:shadow-none">
            <div className="space-y-2.5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <ScanLine className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">OCR Notes &amp; Diagram Extraction</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Upload handwritten notebook pages to extract formulas alongside cropped schematics, ray diagrams, geometry figures, and vector SVGs.
              </p>
            </div>
            <div className="pt-2 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-medium">
              PNG Crop + Vector SVG Export
            </div>
          </div>

          <div className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 space-y-3 flex flex-col justify-between shadow-sm dark:shadow-none">
            <div className="space-y-2.5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <Calculator className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">KaTeX Formula Typesetting</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Fractions, exponents, radicals, geometric proofs, and chemical reactions render cleanly across every viewport.
              </p>
            </div>
            <div className="pt-2 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-medium">
              Clean Math &amp; Chemistry Syntax
            </div>
          </div>

          <div className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 space-y-3 flex flex-col justify-between shadow-sm dark:shadow-none">
            <div className="space-y-2.5">
              <img
                src="/chatbot-icon.jpg"
                alt="Study Chat"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-cover border border-emerald-500/40"
              />
              <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">24/7 NCERT Study Chat</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Ask concept questions, numerical derivations, or equation balancing steps and generate instant practice tests from any topic.
              </p>
            </div>
            <div className="pt-2 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-medium">
              Instant Doubt Clearance
            </div>
          </div>

          <div className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 space-y-3 flex flex-col justify-between shadow-sm dark:shadow-none">
            <div className="space-y-2.5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <Database className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">10-Quiz Cloud Vault &amp; Sharing</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Archive tests in your Cloud Vault and share unique 6-character Challenge Codes with classmates or study groups.
              </p>
            </div>
            <div className="pt-2 text-[11px] font-mono text-amber-600 dark:text-amber-400 font-medium">
              Cloud Sync &amp; Challenge Codes
            </div>
          </div>

          <div className="anim-card-hover p-5 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 space-y-3 flex flex-col justify-between shadow-sm dark:shadow-none">
            <div className="space-y-2.5">
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-orange-500 dark:text-orange-400">
                <Flame className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">Attendance &amp; Leaderboard</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Track daily study streaks, inspect subject accuracy breakdowns, and compare scores on the Scholar Leaderboard.
              </p>
            </div>
            <div className="pt-2 text-[11px] font-mono text-orange-600 dark:text-orange-400 font-medium">
              Habit Building &amp; Rankings
            </div>
          </div>
        </div>
      </section>

      {/* CURRICULUM SPOTLIGHT */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-6 sm:p-8 space-y-6 shadow-sm dark:shadow-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              Curriculum Coverage
            </span>
            <h3 className="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white">
              Official NCERT Textbooks Supported
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Browse syllabus groupings across all grades and textbook editions.
            </p>
          </div>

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
            <div key={idx} className="anim-card-hover p-4 rounded-lg bg-slate-50 dark:bg-[#07090E] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 space-y-1.5">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{item.name}</h4>
              </div>
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono">
                Books: {item.books}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {item.focus}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* SEPARATE CLASS 9 TO 12 CATALOGUE SECTION */}
      {onOpenSeniorSyllabus && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm dark:shadow-none">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">
              <Library className="w-3.5 h-3.5" />
              <span>Dedicated Section &middot; Classes 9 to 12</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white">
              Class 9–12 Selected Subjects Catalogue
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Browse 70 NCERT textbooks across Mathematics, SST, Science, Hindi, English, and IT for Classes 9–12 with direct chapter PDF links and edition notes.
            </p>
          </div>

          <button
            onClick={onOpenSeniorSyllabus}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-emerald-500 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 text-emerald-700 dark:text-emerald-400 hover:text-slate-950 font-bold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Library className="w-4 h-4" />
            <span>Explore Class 9–12 Catalogue</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      )}

      {/* BOTTOM CTA BANNER */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-8 sm:p-10 space-y-6 shadow-sm dark:shadow-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
              Get Started
            </div>
            <h3 className="text-2xl sm:text-3xl font-extrabold font-display text-slate-900 dark:text-white">
              Ready to test your NCERT concepts?
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Sign in with Google to access custom quizzes, OCR diagram scanning, your Cloud Vault, attendance streaks, and Study Chat.
            </p>
          </div>

          <button
            onClick={onTakeToLogin}
            className="flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogIn className="w-4 h-4" />
            <span>Continue to Sign In</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
          <span>Protected with Google Identity &amp; Cloud Sync</span>
          <button
            onClick={onOpenAdminAuth}
            className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors font-medium cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Educator &amp; Admin Portal</span>
          </button>
        </div>
      </section>

    </div>
  );
};
