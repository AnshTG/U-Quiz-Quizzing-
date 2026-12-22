import React from 'react';
import { Mail, AtSign, ExternalLink, ShieldCheck, Globe } from 'lucide-react';
import { AppState } from '../types';

interface FooterProps {
  onNavigate: (view: AppState) => void;
  onOpenCustomQuiz?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, onOpenCustomQuiz }) => {
  return (
    <footer className="w-full border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-24 md:pb-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">

          {/* Col 1: Brand & Mission */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/uquiz-logo.jpg"
                alt="U Quiz Official Logo"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <span className="text-base font-bold font-display text-slate-900 dark:text-white tracking-tight">
                U Quiz <span className="text-emerald-600 dark:text-emerald-400 font-mono text-[11px] font-semibold uppercase ml-1">NCERT</span>
              </span>
            </div>
            <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm leading-relaxed max-w-md">
              Structured assessment workspace aligned with the official NCERT syllabus for Classes 1 to 12. Features chapter-level quizzes, OCR notes scanning, and step-by-step concept rationales.
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Rationalized Syllabus &middot; Classes 1–12 &middot; KaTeX Ready</span>
            </div>
          </div>

          {/* Col 2: Navigation */}
          <div className="space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">
              Workspace
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(AppState.HOME)}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  Home Dashboard
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenCustomQuiz ? onOpenCustomQuiz() : onNavigate(AppState.SETUP)}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  Quiz Builder
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(AppState.CURRICULUM)}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  NCERT Curriculum
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(AppState.SENIOR_SYLLABUS)}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  Class 9–12 Catalogue
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(AppState.GAME)}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  Grid Shift Game
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(AppState.HISTORY)}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  Assessment History
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Developer & Contact */}
          <div className="space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">
              Connect &amp; Support
            </h4>
            <div className="space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              <a
                href="https://uquizzes.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors group"
              >
                <Globe className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />
                <span>uquizzes.vercel.app</span>
                <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </a>
              <a
                href="https://instagram.com/anshtgyadav"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors group"
              >
                <AtSign className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />
                <span>@anshtgyadav</span>
                <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              </a>
              <a
                href="mailto:anshyadavtg@gmail.com"
                className="flex items-center gap-2 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors group"
              >
                <Mail className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />
                <span>anshyadavtg@gmail.com</span>
              </a>
            </div>
          </div>

        </div>

        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div>
            &copy; {new Date().getFullYear()} U Quiz &middot; Developed by Ansh Yadav
          </div>
          <div className="font-mono text-[11px]">
            uquizzes.vercel.app &middot; Classes 1–12 NCERT Matrix
          </div>
        </div>
      </div>
    </footer>
  );
};
