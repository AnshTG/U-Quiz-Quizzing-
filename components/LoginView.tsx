import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Database,
  Layers
} from 'lucide-react';
import { CopyErrorButton } from './CopyErrorButton';

interface LoginViewProps {
  onSignIn: () => Promise<void>;
  onOpenAdminAuth: () => void;
  onBackToHome?: () => void;
  error?: string | null;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onSignIn,
  onOpenAdminAuth,
  onBackToHome,
  error
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(error || null);

  const handleGoogleClick = async () => {
    try {
      setIsLoading(true);
      setLocalError(null);
      await onSignIn();
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        return;
      }
      setLocalError(err.message || 'Google Sign-in encountered an issue. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 sm:px-6 py-12">
      <div className="max-w-md w-full space-y-5">

        {onBackToHome && (
          <div className="flex items-center justify-between">
            <button
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#0D1117] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Back to Overview</span>
            </button>
            <span className="text-[11px] font-mono text-slate-500 uppercase tracking-wider">Authentication</span>
          </div>
        )}

        {/* Brand Header */}
        <div className="text-center space-y-3">
          <img
            src="/uquiz-logo.jpg"
            alt="U Quiz Official Logo"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 mx-auto mb-1"
          />

          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-slate-900 dark:text-white flex items-center justify-center gap-2">
              <span>U Quiz</span>
              <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                NCERT
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
              CBSE Classes 1–12 Syllabus Assessment Workspace
            </p>
          </div>
        </div>

        {/* Authentication Card */}
        <div className="p-6 sm:p-7 rounded-xl bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 space-y-5 shadow-sm dark:shadow-none">

          <div className="space-y-1.5 text-center">
            <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
              Sign In with Google
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Access NCERT syllabus tests, OCR diagram scanning, your 10-quiz Cloud Vault, and cross-device progress sync.
            </p>
          </div>

          {(localError || error) && (
            <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-start justify-between gap-2.5 text-xs">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500 dark:text-rose-400" />
                <span className="break-words">{localError || error}</span>
              </div>
              <CopyErrorButton compact errorText={localError || error || ''} />
            </div>
          )}

          <button
            onClick={handleGoogleClick}
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 font-bold text-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed group cursor-pointer"
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-slate-400 border-t-white dark:border-t-slate-900 rounded-full animate-spin" />
            ) : (
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z" />
                <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
              </svg>
            )}
            <span>{isLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
            {!isLoading && <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:translate-x-0.5 transition-transform" />}
          </button>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-center">
              Included in Your Account
            </div>

            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-2.5">
                <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span><strong className="text-slate-900 dark:text-white">10-Quiz Cloud Vault:</strong> Save and organize tests across devices</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span><strong className="text-slate-900 dark:text-white">NCF-SE 2026-27 Practice:</strong> Chapter-wise MCQs &amp; Diagram OCR</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span><strong className="text-slate-900 dark:text-white">Persistent Analytics:</strong> Real-time accuracy &amp; streak sync</span>
              </div>
            </div>
          </div>

        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <span>Secured with Google Identity</span>
          <button
            onClick={onOpenAdminAuth}
            className="flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors font-medium cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Admin Portal</span>
          </button>
        </div>

      </div>
    </div>
  );
};
