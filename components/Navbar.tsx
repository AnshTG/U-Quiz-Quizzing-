import React, { useState, useRef, useEffect } from 'react';
import { AppState, UserProfile, FeatureKey, MaintenanceConfig } from '../types';
import {
  BookOpen,
  History,
  PlusCircle,
  GraduationCap,
  LogIn,
  LogOut,
  QrCode,
  ChevronDown,
  Database,
  Lock,
  Trophy,
  MessageSquare,
  ArrowLeft,
  ChevronRight,
  Home,
  Flame,
  Bug,
  AtSign,
  Edit3,
  CheckCircle2,
  WifiOff,
  Smartphone,
  Library,
  Gamepad2,
  Settings
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeSwitch } from './ThemeSwitch';
import { NotchedFloatingDock } from './NotchedFloatingDock';
import { isHapticsEnabled, setHapticsEnabled, triggerHaptic } from '../services/haptics';

interface NavbarProps {
  currentView: AppState;
  onNavigate: (view: AppState) => void;
  isOnline: boolean;
  historyCount?: number;
  savedQuizzesCount?: number;
  user: UserProfile | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenJoinModal: () => void;
  onOpenAdminAuth: () => void;
  onOpenAttendance: () => void;
  onOpenFeedback: () => void;
  onOpenDocs?: () => void;
  onOpenEditUsername?: () => void;
  isAdminUnlocked?: boolean;
  isLoginScreen?: boolean;
  onGoToLogin?: () => void;
  maintenanceConfig?: MaintenanceConfig;
  onFeatureBlocked?: (featureKey: FeatureKey) => void;
  onBack?: () => void;
  backLabel?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  isOnline,
  historyCount = 0,
  savedQuizzesCount = 0,
  user,
  onSignIn,
  onSignOut,
  onOpenJoinModal,
  onOpenAdminAuth,
  onOpenAttendance,
  onOpenFeedback,
  onOpenDocs,
  onOpenEditUsername,
  isAdminUnlocked = false,
  isLoginScreen,
  onGoToLogin,
  maintenanceConfig,
  onFeatureBlocked,
  onBack,
  backLabel,
}) => {
  const isAuthenticated = !!(user || isAdminUnlocked);
  const isLogin = isLoginScreen !== undefined ? isLoginScreen : !isAuthenticated;
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [hapticsOn, setHapticsOn] = useState<boolean>(() => isHapticsEnabled());
  const menuRef = useRef<HTMLDivElement>(null);

  const handleToggleHaptics = () => {
    const next = !hapticsOn;
    setHapticsEnabled(next);
    setHapticsOn(next);
    if (next) {
      triggerHaptic('selection');
    }
  };

  const isFeatureUnder = (key: FeatureKey) => {
    if (isAdminUnlocked) return false;
    return !!maintenanceConfig?.features?.[key]?.isUnderMaintenance;
  };

  const handleSafeNavigate = (targetView: AppState) => {
    if (targetView === AppState.CHAT && isFeatureUnder('ai_chat')) {
      onFeatureBlocked?.('ai_chat');
      return;
    }
    if (targetView === AppState.LEADERBOARD && isFeatureUnder('leaderboard')) {
      onFeatureBlocked?.('leaderboard');
      return;
    }
    if (targetView === AppState.CURRICULUM && isFeatureUnder('curriculum')) {
      onFeatureBlocked?.('curriculum');
      return;
    }
    if (targetView === AppState.SETUP && isFeatureUnder('quiz_generation')) {
      onFeatureBlocked?.('quiz_generation');
      return;
    }
    onNavigate(targetView);
  };

  const handleJoinClick = () => {
    if (isFeatureUnder('multiplayer')) {
      onFeatureBlocked?.('multiplayer');
      return;
    }
    onOpenJoinModal();
  };

  const handleFeedbackClick = () => {
    if (isFeatureUnder('feedback_submit')) {
      onFeatureBlocked?.('feedback_submit');
      return;
    }
    onOpenFeedback();
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getViewTitle = (view: AppState): { label: string; icon: any } => {
    switch (view) {
      case AppState.SETUP:
        return { label: 'Assessment Builder', icon: PlusCircle };
      case AppState.CURRICULUM:
        return { label: 'NCERT Curriculum Directory', icon: BookOpen };
      case AppState.SENIOR_SYLLABUS:
        return { label: 'Class 9–12 Syllabus Catalogue', icon: Library };
      case AppState.LEADERBOARD:
        return { label: 'Scholar Leaderboard', icon: Trophy };
      case AppState.SAVED_QUIZZES:
        return { label: 'Cloud Quiz Vault', icon: Database };
      case AppState.CHAT:
        return { label: 'Study Chat & Tutor', icon: MessageSquare };
      case AppState.GAME:
        return { label: 'Grid Shift Game', icon: Gamepad2 };
      case AppState.SETTINGS:
        return { label: 'Settings & Workspace', icon: Settings };
      case AppState.HISTORY:
        return { label: 'Assessment History', icon: History };
      case AppState.QUIZ:
        return { label: 'Active Assessment', icon: CheckCircle2 };
      case AppState.RESULTS:
        return { label: 'Scorecard & Review', icon: Trophy };
      case AppState.SHARED_PREVIEW:
        return { label: 'Shared Challenge', icon: QrCode };
      case AppState.ADMIN:
        return { label: 'Admin Portal', icon: Lock };
      default:
        return { label: 'Home Dashboard', icon: Home };
    }
  };

  const currentViewMeta = getViewTitle(currentView);
  const showBreadcrumbBar = isAuthenticated && !isLogin && currentView !== AppState.HOME && currentView !== AppState.QUIZ && currentView !== AppState.CHAT && currentView !== AppState.LOADING;

  return (
    <>
      <header className="sticky top-0 z-50 w-full px-2.5 sm:px-5 lg:px-8 pt-2 sm:pt-3 pointer-events-none">
        <div className="max-w-7xl mx-auto pointer-events-auto rounded-2xl border border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-[#0D1117]/90 backdrop-blur-xl shadow-lg dark:shadow-2xl shadow-slate-900/10 dark:shadow-black/50 px-3 sm:px-4 h-12 sm:h-14 flex items-center justify-between gap-2">

          {/* Left: Brand Logo & Back Shortcut */}
          <div className="flex items-center gap-2.5 shrink-0">
            {showBreadcrumbBar && (
              <button
                onClick={() => (onBack ? onBack() : onNavigate(AppState.HOME))}
                className="min-h-[36px] min-w-[36px] sm:min-h-[38px] sm:min-w-[38px] p-2 rounded-xl bg-slate-100 dark:bg-[#07090E] hover:bg-slate-200 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer flex items-center justify-center"
                title={backLabel ? `Back to ${backLabel}` : 'Back'}
                aria-label={backLabel ? `Back to ${backLabel}` : 'Back'}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            <div
              onClick={() => onNavigate(AppState.HOME)}
              className="flex items-center gap-2.5 cursor-pointer group select-none shrink-0"
            >
              <img
                src="/uquiz-logo.jpg"
                alt="U Quiz Official Logo"
                referrerPolicy="no-referrer"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover border border-slate-300 dark:border-emerald-500/40 shrink-0 transition-transform duration-200 group-hover:scale-105"
              />
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-bold font-display tracking-tight text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors whitespace-nowrap">
                    U Quiz
                  </span>
                  <span className="text-[10px] font-bold font-mono tracking-wider text-emerald-600 dark:text-emerald-400 uppercase hidden sm:inline">
                    NCERT
                  </span>
                </div>
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-500 tracking-wide hidden xl:block whitespace-nowrap">
                  Classes 1–12 &middot; Assessment
                </span>
              </div>
            </div>
          </div>

          {/* Center: Desktop Navigation Tabs */}
          {!isLogin && (
            isAuthenticated ? (
              <nav className="hidden md:flex items-center gap-0.5 bg-slate-100 dark:bg-[#07090E]/85 p-1 rounded-xl border border-slate-200 dark:border-slate-800/80">
                <button
                  onClick={() => onNavigate(AppState.HOME)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.HOME
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                  <span>Home</span>
                </button>

                <button
                  onClick={() => handleSafeNavigate(AppState.CURRICULUM)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.CURRICULUM
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>Curriculum</span>
                </button>

                <button
                  onClick={() => handleSafeNavigate(AppState.SENIOR_SYLLABUS)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.SENIOR_SYLLABUS
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <Library className={`w-3.5 h-3.5 shrink-0 ${currentView === AppState.SENIOR_SYLLABUS ? 'text-slate-950' : 'text-sky-500 dark:text-sky-400'}`} />
                  <span>Class 9–12</span>
                </button>

                <button
                  onClick={() => handleSafeNavigate(AppState.SAVED_QUIZZES)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.SAVED_QUIZZES
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <Database className="w-3.5 h-3.5 shrink-0" />
                  <span>Vault</span>
                  <span className={`text-[10px] font-mono tabular-nums ${
                    currentView === AppState.SAVED_QUIZZES
                      ? 'text-slate-950 font-bold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}>
                    {savedQuizzesCount}
                  </span>
                </button>

                <button
                  onClick={() => handleSafeNavigate(AppState.LEADERBOARD)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.LEADERBOARD
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-300 hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <Trophy className={`w-3.5 h-3.5 shrink-0 ${currentView === AppState.LEADERBOARD ? 'text-slate-950' : 'text-amber-500 dark:text-amber-400'}`} />
                  <span>Leaderboard</span>
                </button>

                <button
                  id="nav-chat-btn"
                  onClick={() => handleSafeNavigate(AppState.CHAT)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.CHAT
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <img
                    src="/chatbot-icon.jpg"
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded object-cover shrink-0"
                  />
                  <span>Chats</span>
                </button>

                <button
                  onClick={() => handleSafeNavigate(AppState.GAME)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.GAME
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Game</span>
                </button>

                <button
                  onClick={() => handleSafeNavigate(AppState.HISTORY)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.HISTORY
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <History className="w-3.5 h-3.5 shrink-0" />
                  <span>History</span>
                  {historyCount > 0 && (
                    <span className={`text-[10px] font-mono tabular-nums ${
                      currentView === AppState.HISTORY
                        ? 'text-slate-950 font-bold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}>
                      {historyCount}
                    </span>
                  )}
                </button>
              </nav>
            ) : (
              <nav className="hidden md:flex items-center gap-0.5 bg-slate-100 dark:bg-[#07090E]/85 p-1 rounded-xl border border-slate-200 dark:border-slate-800/80">
                <a
                  href="/"
                  onClick={(e) => { e.preventDefault(); handleSafeNavigate(AppState.HOME); }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.HOME
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <Home className="w-3.5 h-3.5 shrink-0" />
                  <span>Overview</span>
                </a>

                <a
                  href="/curriculum"
                  onClick={(e) => { e.preventDefault(); handleSafeNavigate(AppState.CURRICULUM); }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.CURRICULUM
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>NCERT Syllabus</span>
                </a>

                <a
                  href="/class-9-12"
                  onClick={(e) => { e.preventDefault(); handleSafeNavigate(AppState.SENIOR_SYLLABUS); }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.SENIOR_SYLLABUS
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <Library className={`w-3.5 h-3.5 shrink-0 ${currentView === AppState.SENIOR_SYLLABUS ? 'text-slate-950' : 'text-sky-500 dark:text-sky-400'}`} />
                  <span>Class 9–12</span>
                </a>

                <button
                  onClick={() => handleSafeNavigate(AppState.GAME)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.GAME
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Game</span>
                </button>

                <a
                  href="/results"
                  onClick={(e) => { e.preventDefault(); handleSafeNavigate(AppState.RESULTS); }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === AppState.RESULTS
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white dark:hover:bg-[#111722]'
                  }`}
                >
                  <Trophy className={`w-3.5 h-3.5 shrink-0 ${currentView === AppState.RESULTS ? 'text-slate-950' : 'text-amber-500 dark:text-amber-400'}`} />
                  <span>Results &amp; Solutions</span>
                </a>
              </nav>
            )
          )}

          {/* Right Section: Black/White Theme Switch, Actions & Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden lg:block">
              <ThemeSwitch />
            </div>
            <div className="lg:hidden">
              <ThemeSwitch compact />
            </div>

            {!isLogin && (
              <>
                {!isOnline && (
                  <span
                    className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-[11px] font-mono font-semibold shrink-0"
                    title="Offline mode active — cached quizzes & assets available"
                  >
                    <WifiOff className="w-3 h-3" />
                    <span>Offline</span>
                  </span>
                )}

                <PWAInstallButton />

                {isAuthenticated ? (
                  <>
                    {onOpenDocs && (
                      <button
                        onClick={onOpenDocs}
                        className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-[#0D1117] hover:bg-slate-200 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        title="Open Documentation, Student Guide & FAQs"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                        <span className="hidden xl:inline">Guide &amp; FAQs</span>
                      </button>
                    )}

                    <button
                      onClick={handleFeedbackClick}
                      className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-[#0D1117] hover:bg-rose-500/10 border border-slate-200 dark:border-slate-800 hover:border-rose-500/30 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      title="Report Bug or Send Feedback"
                    >
                      <Bug className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                      <span className="hidden xl:inline">Report</span>
                    </button>

                    <button
                      onClick={handleJoinClick}
                      className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#0D1117] hover:bg-slate-200 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      title="Enter Quiz Code or Challenge Link"
                    >
                      <QrCode className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span className="hidden sm:inline">Join Code</span>
                    </button>

                    <button
                      onClick={() => handleSafeNavigate(AppState.SETUP)}
                      className="hidden md:flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>New Quiz</span>
                    </button>

                    {user ? (
                      <div className="relative" ref={menuRef}>
                        <button
                          onClick={() => setIsProfileMenuOpen(prev => !prev)}
                          className="flex items-center gap-2 p-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-slate-100 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer shrink-0"
                          aria-label="User Profile Menu"
                        >
                          {user.photoURL ? (
                            <img
                              src={user.photoURL}
                              alt={user.displayName || 'User'}
                              referrerPolicy="no-referrer"
                              className="w-6 h-6 rounded-md object-cover border border-slate-300 dark:border-slate-700"
                            />
                          ) : (
                            <div className="w-6 h-6 rounded-md bg-emerald-500 flex items-center justify-center text-slate-950 font-bold text-xs">
                              {user.displayName ? user.displayName.charAt(0).toUpperCase() : 'U'}
                            </div>
                          )}

                          {user.currentStreak && user.currentStreak > 0 ? (
                            <span className="hidden md:inline-flex items-center gap-1 text-orange-500 dark:text-orange-400 text-[11px] font-bold font-mono tabular-nums">
                              <Flame className="w-3 h-3" />
                              {user.currentStreak}d
                            </span>
                          ) : null}

                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 hidden xl:inline max-w-[90px] truncate">
                            {user.displayName?.split(' ')[0] || 'User'}
                          </span>
                          <ChevronDown className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                        </button>

                        {isProfileMenuOpen && (
                          <div className="anim-menu-in absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-2.5 shadow-2xl space-y-2 z-50">
                            <div className="p-2.5 bg-slate-50 dark:bg-[#111722] rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-900 dark:text-white truncate block">
                                  {user.displayName || 'Google User'}
                                </span>
                                {user.currentStreak && user.currentStreak > 0 && (
                                  <span className="text-[11px] font-mono text-orange-500 dark:text-orange-400 font-bold tabular-nums">
                                    {user.currentStreak}d streak
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono font-bold truncate flex items-center gap-0.5">
                                  <AtSign className="w-3 h-3 shrink-0" />
                                  {user.username || 'scholar'}
                                </span>
                                {onOpenEditUsername && (
                                  <button
                                    onClick={() => {
                                      setIsProfileMenuOpen(false);
                                      onOpenEditUsername();
                                    }}
                                    className="px-1.5 py-0.5 rounded text-[10px] font-semibold text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-300 bg-white dark:bg-[#0D1117] hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 flex items-center gap-1 cursor-pointer transition-colors"
                                    title="Change your unique handle"
                                  >
                                    <Edit3 className="w-2.5 h-2.5" />
                                    <span>Edit</span>
                                  </button>
                                )}
                              </div>
                              <span className="text-[10px] text-slate-500 truncate block font-mono">
                                {user.email}
                              </span>
                            </div>

                            <div className="space-y-0.5">
                              {onOpenEditUsername && (
                                <button
                                  onClick={() => {
                                    setIsProfileMenuOpen(false);
                                    onOpenEditUsername();
                                  }}
                                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors text-left cursor-pointer"
                                >
                                  <div className="flex items-center gap-2">
                                    <AtSign className="w-3.5 h-3.5" />
                                    <span>Customize Handle</span>
                                  </div>
                                  <span className="text-[10px] font-mono font-bold">
                                    @{user.username || 'scholar'}
                                  </span>
                                </button>
                              )}

                              <button
                                onClick={() => {
                                  setIsProfileMenuOpen(false);
                                  onOpenAttendance();
                                }}
                                className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-2">
                                  <Flame className="w-3.5 h-3.5 text-orange-500 dark:text-orange-400" />
                                  <span>Attendance &amp; Streak</span>
                                </div>
                                <span className="text-[10px] font-mono text-orange-500 dark:text-orange-400 font-bold tabular-nums">
                                  {user.currentStreak || 1}d
                                </span>
                              </button>

                              <button
                                onClick={() => {
                                  setIsProfileMenuOpen(false);
                                  onNavigate(AppState.SAVED_QUIZZES);
                                }}
                                className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#111722] transition-colors text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-2">
                                  <Database className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                                  <span>Cloud Quiz Vault</span>
                                </div>
                                <span className="text-[10px] font-mono text-sky-600 dark:text-sky-400 font-bold tabular-nums">
                                  {savedQuizzesCount}/50
                                </span>
                              </button>

                              <button
                                onClick={() => {
                                  setIsProfileMenuOpen(false);
                                  handleSafeNavigate(AppState.LEADERBOARD);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition-colors text-left cursor-pointer"
                              >
                                <Trophy className="w-3.5 h-3.5" />
                                <span>Leaderboard Rankings</span>
                              </button>

                              <button
                                onClick={() => {
                                  setIsProfileMenuOpen(false);
                                  handleSafeNavigate(AppState.CHAT);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-teal-600 dark:text-teal-400 hover:bg-teal-500/10 transition-colors text-left cursor-pointer"
                              >
                                <img
                                  src="/chatbot-icon.jpg"
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="w-4 h-4 rounded object-cover shrink-0"
                                />
                                <span>Study Chat &amp; Tutor</span>
                              </button>

                              <button
                                onClick={() => {
                                  setIsProfileMenuOpen(false);
                                  handleSafeNavigate(AppState.GAME);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors text-left cursor-pointer"
                              >
                                <Gamepad2 className="w-3.5 h-3.5" />
                                <span>Grid Shift Game</span>
                              </button>

                              <button
                                onClick={() => {
                                  setIsProfileMenuOpen(false);
                                  handleSafeNavigate(AppState.HISTORY);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#111722] transition-colors text-left cursor-pointer"
                              >
                                <History className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                                <span>Quiz History &amp; Analytics</span>
                              </button>

                              <button
                                onClick={() => {
                                  setIsProfileMenuOpen(false);
                                  if (onOpenDocs) onOpenDocs();
                                }}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/10 transition-colors text-left cursor-pointer"
                              >
                                <BookOpen className="w-3.5 h-3.5" />
                                <span>Student &amp; Study Guide</span>
                              </button>

                              <button
                                onClick={() => {
                                  setIsProfileMenuOpen(false);
                                  handleFeedbackClick();
                                }}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors text-left cursor-pointer"
                              >
                                <Bug className="w-3.5 h-3.5" />
                                <span>Report Bug &amp; Feedback</span>
                              </button>

                              <button
                                type="button"
                                data-haptic="custom"
                                onClick={handleToggleHaptics}
                                className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#111722] transition-colors text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-2">
                                  <Smartphone className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                                  <span>Haptic Feedback</span>
                                </div>
                                <span
                                  className={`text-[10px] font-mono font-bold uppercase ${
                                    hapticsOn ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'
                                  }`}
                                >
                                  {hapticsOn ? 'On' : 'Off'}
                                </span>
                              </button>

                              <button
                                onClick={() => {
                                  setIsProfileMenuOpen(false);
                                  onOpenAdminAuth();
                                }}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition-colors text-left cursor-pointer"
                              >
                                <Lock className="w-3.5 h-3.5" />
                                <span>Admin Portal</span>
                              </button>

                              <div className="pt-1 border-t border-slate-200 dark:border-slate-800">
                                <button
                                  onClick={() => {
                                    setIsProfileMenuOpen(false);
                                    onSignOut();
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors text-left cursor-pointer"
                                >
                                  <LogOut className="w-3.5 h-3.5" />
                                  <span>Sign Out</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <button
                        onClick={onSignIn}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#0D1117] hover:bg-slate-200 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        title="Sign In with Google"
                      >
                        <LogIn className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span className="hidden sm:inline">Sign In</span>
                      </button>
                    )}
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    {onOpenDocs && (
                      <button
                        onClick={onOpenDocs}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#0D1117] hover:bg-slate-200 dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        title="Open Student & Educator Guide"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                        <span className="hidden sm:inline">Guide</span>
                      </button>
                    )}

                    <button
                      onClick={onGoToLogin || onSignIn}
                      className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      title="Sign In with Google Account"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign In</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Floating Breadcrumb Bar on Sub-Views */}
        {showBreadcrumbBar && (
          <div
            key={`breadcrumb-${currentView}`}
            className="anim-slide-down max-w-7xl mx-auto mt-1.5 pointer-events-auto rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#0D1117]/88 backdrop-blur-xl px-3.5 py-1.5 shadow-md dark:shadow-lg"
          >
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 truncate">
                <button
                  onClick={() => (onBack ? onBack() : onNavigate(AppState.HOME))}
                  className="flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 font-semibold transition-colors cursor-pointer shrink-0 group"
                >
                  <ArrowLeft className="w-3 h-3 transition-transform group-hover:-translate-x-0.5" />
                  <span>{backLabel || 'Dashboard'}</span>
                </button>
                <ChevronRight className="w-3 h-3 text-slate-400 dark:text-slate-600 shrink-0" />
                <div className="flex items-center gap-1.5 text-slate-900 dark:text-slate-200 font-bold truncate">
                  <currentViewMeta.icon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate">{currentViewMeta.label}</span>
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-3 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                <button
                  onClick={() => onNavigate(AppState.CURRICULUM)}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  Curriculum
                </button>
                <span>&middot;</span>
                <button
                  onClick={() => onNavigate(AppState.SENIOR_SYLLABUS)}
                  className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                >
                  Class 9–12
                </button>
                <span>&middot;</span>
                <button
                  onClick={() => onNavigate(AppState.SAVED_QUIZZES)}
                  className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer tabular-nums"
                >
                  Vault ({savedQuizzesCount})
                </button>
                <span>&middot;</span>
                <button
                  onClick={() => onNavigate(AppState.GAME)}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  Grid Shift
                </button>
                <span>&middot;</span>
                <button
                  onClick={() => onNavigate(AppState.CHAT)}
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  Study Chat
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Floating Curved Notched Bottom Dock */}
      {!isLogin && currentView !== AppState.CHAT && currentView !== AppState.QUIZ && currentView !== AppState.LOADING && currentView !== AppState.ADMIN && (
        <NotchedFloatingDock
          currentView={currentView}
          onNavigate={handleSafeNavigate}
          onPrimaryPlusClick={() => handleSafeNavigate(AppState.SETUP)}
        />
      )}
    </>
  );
};
