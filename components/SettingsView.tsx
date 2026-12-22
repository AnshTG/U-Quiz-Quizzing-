import React, { useState } from 'react';
import {
  ArrowLeft,
  AtSign,
  BookOpen,
  Bug,
  Check,
  ChevronRight,
  Copy,
  Database,
  Edit3,
  Flame,
  Gamepad2,
  History,
  Library,
  Lock,
  LogIn,
  LogOut,
  Moon,
  Settings,
  Share2,
  Smartphone,
  Sun,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { AppState, UserProfile } from '../types';
import { useAppTheme } from '../services/theme';
import { isHapticsEnabled, setHapticsEnabled, triggerHaptic } from '../services/haptics';

interface SettingsViewProps {
  user: UserProfile | null;
  isAdminUnlocked?: boolean;
  savedQuizzesCount?: number;
  historyCount?: number;
  onNavigate: (view: AppState) => void;
  onBack?: () => void;
  backLabel?: string;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenDocs: () => void;
  onOpenFeedback: () => void;
  onOpenAdminAuth: () => void;
  onOpenAttendance: () => void;
  onOpenEditUsername: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  isAdminUnlocked = false,
  savedQuizzesCount = 0,
  historyCount = 0,
  onNavigate,
  onBack,
  backLabel,
  onSignIn,
  onSignOut,
  onOpenDocs,
  onOpenFeedback,
  onOpenAdminAuth,
  onOpenAttendance,
  onOpenEditUsername,
}) => {
  const { theme, setTheme } = useAppTheme();
  const isDark = theme === 'dark';
  const [hapticsOn, setHapticsOn] = useState<boolean>(() => isHapticsEnabled());
  const [copiedLink, setCopiedLink] = useState(false);

  const isAuthenticated = !!(user || isAdminUnlocked);

  const handleToggleHaptics = () => {
    const next = !hapticsOn;
    setHapticsEnabled(next);
    setHapticsOn(next);
    if (next) triggerHaptic('selection');
  };

  const handleCopyAppLink = async () => {
    triggerHaptic('selection');
    try {
      await navigator.clipboard.writeText('https://uquizzes.vercel.app');
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleProtectedNavigate = (target: AppState) => {
    triggerHaptic('selection');
    if (!isAuthenticated) {
      onSignIn();
      return;
    }
    onNavigate(target);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              if (onBack) onBack();
              else onNavigate(AppState.HOME);
            }}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#0D1117] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{backLabel ? backLabel.replace(/^Back to\s+/i, '') : 'Back'}</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Settings className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <h1 className="text-xl sm:text-2xl font-extrabold font-display tracking-tight text-slate-900 dark:text-white truncate">
                Settings &amp; Workspace
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Appearance, account profile, study shortcuts &amp; support
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            onOpenDocs();
          }}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#0D1117] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Manual &amp; FAQs</span>
        </button>
      </div>

      {/* Account & Scholar Profile Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-5 sm:p-6 shadow-sm dark:shadow-none">
        {user ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Scholar'}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover border border-emerald-500/40 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-emerald-500 flex items-center justify-center text-slate-950 font-extrabold text-xl shrink-0">
                  {user.displayName ? user.displayName.charAt(0).toUpperCase() : 'U'}
                </div>
              )}

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold font-display text-slate-900 dark:text-white truncate">
                    {user.displayName || 'Scholar Account'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      onOpenAttendance();
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-[11px] font-mono font-bold tabular-nums cursor-pointer"
                    title="View Attendance & Streak"
                  >
                    <Flame className="w-3 h-3" />
                    <span>{user.currentStreak || 1}d streak</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-mono font-bold">
                    <AtSign className="w-3 h-3" />
                    {user.username || 'scholar'}
                  </span>
                  {user.email && (
                    <span className="text-slate-500 dark:text-slate-400 font-mono truncate">
                      &middot; {user.email}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onOpenEditUsername();
                }}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#111722] dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Edit Handle</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onSignOut();
                }}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 border border-rose-200 dark:border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <UserIcon className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <h2 className="text-base font-bold font-display text-slate-900 dark:text-white">
                  Guest Session
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                  Sign in with Google to save quizzes in your Cloud Vault, track attendance streaks, and message classmates directly.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                onSignIn();
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In with Google</span>
            </button>
          </div>
        )}
      </section>

      {/* Appearance & Device Preferences */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* White / Black Theme Card */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-5 space-y-4 shadow-sm dark:shadow-none">
          <div className="space-y-1">
            <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
              Theme Appearance
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between crisp White daylight mode and deep Black focus mode.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setTheme('light');
              }}
              aria-pressed={!isDark}
              className={`min-h-[52px] flex items-center justify-center gap-2 px-4 py-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                !isDark
                  ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-[#07090E] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>White Mode</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setTheme('dark');
              }}
              aria-pressed={isDark}
              className={`min-h-[52px] flex items-center justify-center gap-2 px-4 py-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                isDark
                  ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                  : 'bg-slate-50 dark:bg-[#07090E] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Black Mode</span>
            </button>
          </div>
        </div>

        {/* Haptic Feedback & App Link Card */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-5 flex flex-col justify-between gap-4 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
                  Haptic Feedback
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Subtle vibration on option picks &amp; dock taps
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={hapticsOn}
              onClick={handleToggleHaptics}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-mono font-bold transition-colors cursor-pointer shrink-0 ${
                hapticsOn
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-100 dark:bg-[#07090E] text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800'
              }`}
            >
              {hapticsOn ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0 text-xs">
              <Share2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-mono text-slate-600 dark:text-slate-300 truncate">
                https://uquizzes.vercel.app
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyAppLink}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#111722] dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Study Modules & Quick Shortcuts */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-5 sm:p-6 space-y-4 shadow-sm dark:shadow-none">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
              Study Modules &amp; Tools
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Jump directly to syllabus catalogues, saved quizzes, streaks, or arcade
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onNavigate(AppState.SENIOR_SYLLABUS);
            }}
            className="min-h-[60px] p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Library className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">Class 9–12 Catalogue</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Official textbook list</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onNavigate(AppState.LEADERBOARD);
            }}
            className="min-h-[60px] p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Trophy className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">Scholar Ranks</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Leaderboard &amp; XP</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => handleProtectedNavigate(AppState.SAVED_QUIZZES)}
            className="min-h-[60px] p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Database className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">Cloud Quiz Vault</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate tabular-nums">
                  {isAuthenticated ? `${savedQuizzesCount}/10 saved` : 'Sign in to open'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => handleProtectedNavigate(AppState.HISTORY)}
            className="min-h-[60px] p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <History className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">Quiz History</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                  {isAuthenticated ? `${historyCount} attempts` : 'Sign in to view'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onNavigate(AppState.GAME);
            }}
            className="min-h-[60px] p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Gamepad2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">Grid Shift Arcade</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Play tactical 4x4 game</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              if (!user) {
                onSignIn();
              } else {
                onOpenAttendance();
              }
            }}
            className="min-h-[60px] p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Flame className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">Attendance &amp; Streak</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                  {user ? `${user.currentStreak || 1}d active streak` : 'Sign in to track'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </div>
      </section>

      {/* Support, Guide & Admin */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-5 sm:p-6 space-y-3 shadow-sm dark:shadow-none">
        <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
          Documentation, Feedback &amp; Administration
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onOpenDocs();
            }}
            className="min-h-[54px] p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>User Manual &amp; FAQs</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onOpenFeedback();
            }}
            className="min-h-[54px] p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <Bug className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>Report Issue / Feedback</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onOpenAdminAuth();
            }}
            className="min-h-[54px] p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#07090E] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{isAdminUnlocked ? 'Admin Portal (Unlocked)' : 'Admin Portal'}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </div>
      </section>
    </div>
  );
};
