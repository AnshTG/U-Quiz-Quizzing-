import React, { useState, useRef, useEffect } from 'react';
import { AppState, UserProfile, FeatureKey, MaintenanceConfig } from '../types';
import {
  BookOpen,
  History,
  PlusCircle,
  LogIn,
  LogOut,
  QrCode,
  ChevronDown,
  Database,
  Lock,
  Trophy,
  MessageSquare,
  ArrowLeft,
  Home,
  Flame,
  Bug,
  AtSign,
  Edit3,
  WifiOff,
  Library,
  Gamepad2,
  Settings,
  CheckCircle2,
  FileText,
  Users
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeSwitch } from './ThemeSwitch';
import { NotchedFloatingDock } from './NotchedFloatingDock';

type MenuGroup = 'study' | 'practice' | 'social' | 'profile' | null;

const MAX_VAULT_LIMIT = 10;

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
  const [openMenu, setOpenMenu] = useState<MenuGroup>(null);
  const navContainerRef = useRef<HTMLDivElement>(null);

  const isFeatureUnder = (key: FeatureKey) => {
    if (isAdminUnlocked) return false;
    return !!maintenanceConfig?.features?.[key]?.isUnderMaintenance;
  };

  const closeMenus = () => setOpenMenu(null);

  const handleSafeNavigate = (targetView: AppState) => {
    closeMenus();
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
    closeMenus();
    if (isFeatureUnder('multiplayer')) {
      onFeatureBlocked?.('multiplayer');
      return;
    }
    onOpenJoinModal();
  };

  const handleFeedbackClick = () => {
    closeMenus();
    if (isFeatureUnder('feedback_submit')) {
      onFeatureBlocked?.('feedback_submit');
      return;
    }
    onOpenFeedback();
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (navContainerRef.current && !navContainerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const isStudyActive =
    currentView === AppState.HOME ||
    currentView === AppState.CURRICULUM ||
    currentView === AppState.SENIOR_SYLLABUS;

  const isPracticeActive =
    currentView === AppState.SETUP ||
    currentView === AppState.SAVED_QUIZZES ||
    currentView === AppState.HISTORY ||
    currentView === AppState.GAME ||
    currentView === AppState.QUIZ ||
    currentView === AppState.RESULTS;

  const isSocialActive =
    currentView === AppState.CHAT ||
    currentView === AppState.LEADERBOARD ||
    currentView === AppState.SHARED_PREVIEW;

  const showBackShortcut =
    isAuthenticated &&
    !isLogin &&
    currentView !== AppState.HOME &&
    currentView !== AppState.QUIZ &&
    currentView !== AppState.CHAT &&
    currentView !== AppState.LOADING;

  const toggleMenu = (group: MenuGroup) => {
    setOpenMenu((prev) => (prev === group ? null : group));
  };

  const menuButtonClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
      active
        ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/10'
        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#111722]'
    }`;

  const dropdownItemClass = (active: boolean) =>
    `w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
      active
        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#111722]'
    }`;

  return (
    <>
      <header
        ref={navContainerRef}
        className="sticky top-0 z-50 w-full bg-white dark:bg-[#0D1117] border-b border-slate-200 dark:border-slate-800"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">

          {/* Zone 1 (Left): Back Shortcut + Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0 min-w-0">
            {showBackShortcut && (
              <button
                type="button"
                onClick={() => (onBack ? onBack() : onNavigate(AppState.HOME))}
                className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer flex items-center justify-center shrink-0"
                title={backLabel ? `Back to ${backLabel}` : 'Back'}
                aria-label={backLabel ? `Back to ${backLabel}` : 'Back'}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSafeNavigate(AppState.HOME)}
              className="flex items-center gap-2.5 cursor-pointer group select-none shrink-0"
            >
              <img
                src="/uquiz-logo.jpg"
                alt="U Quiz"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="flex items-baseline gap-1.5">
                <span className="text-base font-bold font-display tracking-tight text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors whitespace-nowrap">
                  U Quiz
                </span>
                <span className="text-[10px] font-semibold font-mono tracking-wider text-emerald-600 dark:text-emerald-400 uppercase hidden sm:inline">
                  NCERT
                </span>
              </div>
            </button>
          </div>

          {/* Zone 2 (Center): Grouped Study, Practice, and Social Menus */}
          {!isLogin && (
            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
              {/* STUDY */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleMenu('study')}
                  aria-expanded={openMenu === 'study'}
                  aria-haspopup="menu"
                  className={menuButtonClass(isStudyActive || openMenu === 'study')}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>Study</span>
                  <ChevronDown className={`w-3 h-3 transition-transform duration-150 ${openMenu === 'study' ? 'rotate-180' : ''}`} />
                </button>

                {openMenu === 'study' && (
                  <div
                    role="menu"
                    className="anim-menu-in absolute left-0 mt-2 w-60 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-1.5 shadow-lg z-50 space-y-0.5"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleSafeNavigate(AppState.HOME)}
                      className={dropdownItemClass(currentView === AppState.HOME)}
                    >
                      <span className="flex items-center gap-2.5">
                        <Home className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-semibold">{isAuthenticated ? 'Home Dashboard' : 'Overview'}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleSafeNavigate(AppState.CURRICULUM)}
                      className={dropdownItemClass(currentView === AppState.CURRICULUM)}
                    >
                      <span className="flex items-center gap-2.5">
                        <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-semibold">NCERT Curriculum</span>
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">1–12</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleSafeNavigate(AppState.SENIOR_SYLLABUS)}
                      className={dropdownItemClass(currentView === AppState.SENIOR_SYLLABUS)}
                    >
                      <span className="flex items-center gap-2.5">
                        <Library className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-semibold">Class 9–12 Catalogue</span>
                      </span>
                    </button>
                    {onOpenDocs && (
                      <>
                        <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            closeMenus();
                            onOpenDocs();
                          }}
                          className={dropdownItemClass(false)}
                        >
                          <span className="flex items-center gap-2.5">
                            <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                            <span className="text-xs font-semibold">Student Manual &amp; Guide</span>
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* PRACTICE */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleMenu('practice')}
                  aria-expanded={openMenu === 'practice'}
                  aria-haspopup="menu"
                  className={menuButtonClass(isPracticeActive || openMenu === 'practice')}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Practice</span>
                  <ChevronDown className={`w-3 h-3 transition-transform duration-150 ${openMenu === 'practice' ? 'rotate-180' : ''}`} />
                </button>

                {openMenu === 'practice' && (
                  <div
                    role="menu"
                    className="anim-menu-in absolute left-0 mt-2 w-60 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-1.5 shadow-lg z-50 space-y-0.5"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => isAuthenticated ? handleSafeNavigate(AppState.SETUP) : (closeMenus(), (onGoToLogin || onSignIn)())}
                      className={dropdownItemClass(currentView === AppState.SETUP)}
                    >
                      <span className="flex items-center gap-2.5">
                        <PlusCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-semibold">Quiz Builder</span>
                      </span>
                    </button>
                    {isAuthenticated ? (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleSafeNavigate(AppState.SAVED_QUIZZES)}
                          className={dropdownItemClass(currentView === AppState.SAVED_QUIZZES)}
                        >
                          <span className="flex items-center gap-2.5">
                            <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="text-xs font-semibold">Cloud Vault</span>
                          </span>
                          <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {savedQuizzesCount}/{MAX_VAULT_LIMIT}
                          </span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleSafeNavigate(AppState.HISTORY)}
                          className={dropdownItemClass(currentView === AppState.HISTORY)}
                        >
                          <span className="flex items-center gap-2.5">
                            <History className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                            <span className="text-xs font-semibold">History &amp; Analytics</span>
                          </span>
                          {historyCount > 0 && (
                            <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {historyCount}
                            </span>
                          )}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleSafeNavigate(AppState.RESULTS)}
                        className={dropdownItemClass(currentView === AppState.RESULTS)}
                      >
                        <span className="flex items-center gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                          <span className="text-xs font-semibold">Sample Results &amp; Solutions</span>
                        </span>
                      </button>
                    )}
                    <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleSafeNavigate(AppState.GAME)}
                      className={dropdownItemClass(currentView === AppState.GAME)}
                    >
                      <span className="flex items-center gap-2.5">
                        <Gamepad2 className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span className="text-xs font-semibold">Grid Shift Game</span>
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* SOCIAL */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleMenu('social')}
                  aria-expanded={openMenu === 'social'}
                  aria-haspopup="menu"
                  className={menuButtonClass(isSocialActive || openMenu === 'social')}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>Social</span>
                  <ChevronDown className={`w-3 h-3 transition-transform duration-150 ${openMenu === 'social' ? 'rotate-180' : ''}`} />
                </button>

                {openMenu === 'social' && (
                  <div
                    role="menu"
                    className="anim-menu-in absolute left-0 mt-2 w-60 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-1.5 shadow-lg z-50 space-y-0.5"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleSafeNavigate(AppState.CHAT)}
                      className={dropdownItemClass(currentView === AppState.CHAT)}
                    >
                      <span className="flex items-center gap-2.5">
                        <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-semibold">Study Chat &amp; DMs</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleSafeNavigate(AppState.LEADERBOARD)}
                      className={dropdownItemClass(currentView === AppState.LEADERBOARD)}
                    >
                      <span className="flex items-center gap-2.5">
                        <Trophy className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-semibold">Leaderboard</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleJoinClick}
                      className={dropdownItemClass(currentView === AppState.SHARED_PREVIEW)}
                    >
                      <span className="flex items-center gap-2.5">
                        <QrCode className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span className="text-xs font-semibold">Join Challenge Code</span>
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </nav>
          )}

          {/* Zone 3 (Right): Theme Toggle + Primary CTA + Profile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            {!isOnline && (
              <span
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#111722] text-slate-700 dark:text-slate-300 text-[11px] font-mono font-medium shrink-0"
                title="Offline mode active"
              >
                <WifiOff className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>Offline</span>
              </span>
            )}

            <PWAInstallButton />

            <div className="hidden lg:block">
              <ThemeSwitch />
            </div>
            <div className="lg:hidden">
              <ThemeSwitch compact />
            </div>

            {!isLogin && (
              isAuthenticated ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleSafeNavigate(AppState.SETUP)}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>New Quiz</span>
                  </button>

                  {user ? (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => toggleMenu('profile')}
                        aria-expanded={openMenu === 'profile'}
                        aria-haspopup="menu"
                        aria-label="Account Menu"
                        className="flex items-center gap-2 px-1.5 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-slate-100 dark:bg-[#111722] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer shrink-0"
                      >
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt={user.displayName || 'User'}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-md object-cover border border-slate-200 dark:border-slate-700"
                          />
                        ) : (
                          <div className="w-6 h-6 rounded-md bg-emerald-500 flex items-center justify-center text-slate-950 font-bold text-xs">
                            {user.displayName ? user.displayName.charAt(0).toUpperCase() : 'U'}
                          </div>
                        )}
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 hidden xl:inline max-w-[96px] truncate">
                          {user.displayName?.split(' ')[0] || 'Account'}
                        </span>
                        <ChevronDown className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                      </button>

                      {openMenu === 'profile' && (
                        <div
                          role="menu"
                          className="anim-menu-in absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1117] p-2 shadow-lg space-y-1.5 z-50"
                        >
                          <div className="p-2.5 bg-slate-50 dark:bg-[#111722] rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {user.displayName || 'Scholar'}
                              </span>
                              {user.currentStreak && user.currentStreak > 0 ? (
                                <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums shrink-0">
                                  {user.currentStreak}d
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono truncate flex items-center gap-0.5">
                                <AtSign className="w-3 h-3 shrink-0" />
                                {user.username || 'scholar'}
                              </span>
                              {onOpenEditUsername && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    closeMenus();
                                    onOpenEditUsername();
                                  }}
                                  className="px-1.5 py-0.5 rounded text-[10px] font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 bg-white dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 flex items-center gap-1 cursor-pointer transition-colors"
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
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => handleSafeNavigate(AppState.SETTINGS)}
                              className={dropdownItemClass(currentView === AppState.SETTINGS)}
                            >
                              <span className="flex items-center gap-2.5 text-xs font-medium">
                                <Settings className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <span>Settings</span>
                              </span>
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                closeMenus();
                                onOpenAttendance();
                              }}
                              className={dropdownItemClass(false)}
                            >
                              <span className="flex items-center gap-2.5 text-xs font-medium">
                                <Flame className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>Attendance &amp; Streak</span>
                              </span>
                              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                                {user.currentStreak || 1}d
                              </span>
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              onClick={handleFeedbackClick}
                              className={dropdownItemClass(false)}
                            >
                              <span className="flex items-center gap-2.5 text-xs font-medium">
                                <Bug className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <span>Report Issue</span>
                              </span>
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                closeMenus();
                                onOpenAdminAuth();
                              }}
                              className={dropdownItemClass(currentView === AppState.ADMIN)}
                            >
                              <span className="flex items-center gap-2.5 text-xs font-medium">
                                <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <span>Admin Portal</span>
                              </span>
                            </button>

                            <div className="pt-1 mt-1 border-t border-slate-200 dark:border-slate-800">
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  closeMenus();
                                  onSignOut();
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors text-left cursor-pointer"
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
                      type="button"
                      onClick={onSignIn}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#111722] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <LogIn className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span className="hidden sm:inline">Sign In</span>
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={onGoToLogin || onSignIn}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
              )
            )}
          </div>
        </div>
      </header>

      {/* Compact Mobile Bottom Navigation Bar */}
      {!isLogin &&
        currentView !== AppState.CHAT &&
        currentView !== AppState.QUIZ &&
        currentView !== AppState.LOADING &&
        currentView !== AppState.ADMIN && (
          <NotchedFloatingDock
            currentView={currentView}
            onNavigate={handleSafeNavigate}
            onPrimaryPlusClick={() => handleSafeNavigate(AppState.SETUP)}
          />
        )}
    </>
  );
};
