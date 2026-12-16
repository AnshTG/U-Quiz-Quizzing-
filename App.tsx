import React, { useState, useEffect, useRef } from 'react';
import { AppState, QuizConfig, Question, QuizResultRecord, SyllabusYear, UserProfile, MaintenanceConfig, FeatureKey, RetryIncorrectQuestion, QuestionDiscussionContext } from './types';
import { generateQuestions } from './services/geminiService';
import { 
  listenToAuthChanges, 
  signInWithGoogle, 
  signOutUser, 
  saveQuizResultToCloud,
  fetchUserSavedQuizzes,
  fetchUserQuizHistory,
  getCachedUserHistory,
  getCachedSavedQuizzes,
  testFirestoreConnection,
  listenToMaintenanceMode,
  getISTDateString,
  getISTTimeString
} from './services/firebase';
import { ensureMonthlyCatalogueAutoSync } from './services/seniorCatalogue';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { SetupView } from './components/SetupView';
import { LoadingView } from './components/LoadingView';
import { QuizView } from './components/QuizView';
import { ResultsView } from './components/ResultsView';
import { CurriculumView } from './components/CurriculumView';
import { Class9To12CatalogueView } from './components/Class9To12CatalogueView';
import { HistoryView } from './components/HistoryView';
import { LeaderboardView } from './components/LeaderboardView';
import { ChatView } from './components/ChatView';
import { SharedPreviewView } from './components/SharedPreviewView';
import { SavedQuizzesView } from './components/SavedQuizzesView';
import { AdminView } from './components/AdminView';
import { AdminAuthModal } from './components/AdminAuthModal';
import { AttendanceModal } from './components/AttendanceModal';
import { FeedbackModal } from './components/FeedbackModal';
import { DocumentationModal } from './components/DocumentationModal';
import { LoginView } from './components/LoginView';
import { LandingHomeView } from './components/LandingHomeView';
import { JoinQuizModal } from './components/JoinQuizModal';
import { MaintenanceView } from './components/MaintenanceView';
import { FeatureMaintenanceModal } from './components/FeatureMaintenanceModal';
import { EditUsernameModal } from './components/EditUsernameModal';
import { InfiniteGridGame } from './components/InfiniteGridGame';
import { SettingsView } from './components/SettingsView';
import { PRE_SAVED_BENCHMARK_QUIZZES } from './data/presavedQuizzes';
import { AlertCircle, X, AlertTriangle, ShieldCheck, ArrowLeft, BookOpen, Gamepad2 } from 'lucide-react';
import { validateQuizSubmissionIntegrity } from './services/securityService';
import { setClickAnimationsEnabled } from './services/clickEffects';
import { triggerHaptic } from './services/haptics';
import { CopyErrorButton } from './components/CopyErrorButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ModalPortal } from './components/ModalPortal';
import {
  saveQuizToOfflineBank,
  buildOfflineFallbackQuiz,
  getOfflineAvailableQuestionCount,
} from './services/offlineQuizBank';

const STORAGE_KEY = 'uquiz_ncert_history_v1';

const VIEW_ORDER: Record<AppState, number> = {
  [AppState.HOME]: 0,
  [AppState.CURRICULUM]: 1,
  [AppState.SENIOR_SYLLABUS]: 1,
  [AppState.SAVED_QUIZZES]: 2,
  [AppState.LEADERBOARD]: 3,
  [AppState.CHAT]: 4,
  [AppState.GAME]: 5,
  [AppState.HISTORY]: 5,
  [AppState.SETTINGS]: 6,
  [AppState.SETUP]: 6,
  [AppState.SHARED_PREVIEW]: 6,
  [AppState.LOADING]: 7,
  [AppState.QUIZ]: 8,
  [AppState.RESULTS]: 9,
  [AppState.ADMIN]: 10,
  [AppState.MAINTENANCE]: 11,
};

export default function App() {
  const [view, setView] = useState<AppState>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      if (path.includes('/class-9-12')) return AppState.SENIOR_SYLLABUS;
      if (path.includes('/curriculum')) return AppState.CURRICULUM;
      if (path.includes('/results') || path.includes('/result')) return AppState.RESULTS;
      if (path.includes('/leaderboard')) return AppState.LEADERBOARD;
      if (path.includes('/history')) return AppState.HISTORY;
      if (path.includes('/vault') || path.includes('/saved-quizzes')) return AppState.SAVED_QUIZZES;
      if (path.includes('/chat')) return AppState.CHAT;
      if (path.includes('/game')) return AppState.GAME;
      if (path.includes('/settings')) return AppState.SETTINGS;
      if (path.includes('/setup')) return AppState.SETUP;
    }
    return AppState.HOME;
  });
  const [viewHistory, setViewHistory] = useState<AppState[]>([]);
  const [pageAnimClass, setPageAnimClass] = useState<'anim-page-forward' | 'anim-page-backward' | 'anim-page-scale'>('anim-page-scale');
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [savedQuizzesCount, setSavedQuizzesCount] = useState<number>(0);
  const [showLoginScreen, setShowLoginScreen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      return path.includes('/login') || path.includes('/signin');
    }
    return false;
  });
  
  // Admin authentication state
  const [isAdminUnlocked, setIsAdminUnlocked] = useState<boolean>(false);
  const [isAdminAuthModalOpen, setIsAdminAuthModalOpen] = useState<boolean>(false);
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState<boolean>(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState<boolean>(false);
  const [isEditUsernameModalOpen, setIsEditUsernameModalOpen] = useState<boolean>(false);
  const [isDocumentationModalOpen, setIsDocumentationModalOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      return path.includes('/guide');
    }
    return false;
  });

  // Shared challenge state
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [sharedQuizId, setSharedQuizId] = useState<string | null>(null);
  
  // Active quiz config and state
  const [currentConfig, setCurrentConfig] = useState<QuizConfig>({
    class: '',
    subject: '',
    topics: [],
    strength: 'Medium',
    quantity: 10,
    timeLimitMinutes: 0,
    syllabusYear: '2026-27'
  });

  const [questions, setQuestions] = useState<Question[]>([]);
  const [userAnswers, setUserAnswers] = useState<(string | null)[]>([]);
  const [timeSpentSeconds, setTimeSpentSeconds] = useState<number>(0);
  const [activeQuestionDiscussion, setActiveQuestionDiscussion] = useState<QuestionDiscussionContext | null>(null);
  const [satisfiedQuestionIndices, setSatisfiedQuestionIndices] = useState<number[]>([]);
  const [lastDiscussedQuestionIndex, setLastDiscussedQuestionIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const generationAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (error) {
      triggerHaptic('error');
    }
  }, [error]);

  // Local storage history
  const [history, setHistory] = useState<QuizResultRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Maintenance mode state
  const [maintenanceConfig, setMaintenanceConfig] = useState<MaintenanceConfig>({ isActive: false });
  const [isMaintenanceChecking, setIsMaintenanceChecking] = useState<boolean>(true);
  const [blockedFeatureKey, setBlockedFeatureKey] = useState<FeatureKey | null>(null);

  // Listen to Maintenance mode
  useEffect(() => {
    // Safety timer so offline/slow connections don't hang the initial boot screen indefinitely
    const safetyTimer = setTimeout(() => {
      setIsMaintenanceChecking(false);
    }, 1200);

    const unsubscribe = listenToMaintenanceMode((config) => {
      setMaintenanceConfig(config);
      setIsMaintenanceChecking(false);
      clearTimeout(safetyTimer);
    });
    return () => {
      unsubscribe();
      clearTimeout(safetyTimer);
    };
  }, []);

  // Track online/offline status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Synchronize global click animations with maintenance settings
  useEffect(() => {
    if (maintenanceConfig?.features?.interactive_animations?.isUnderMaintenance) {
      setClickAnimationsEnabled(false);
    } else {
      setClickAnimationsEnabled(true);
    }
  }, [maintenanceConfig?.features?.interactive_animations?.isUnderMaintenance]);

  // Firebase Auth State Listener + Instant Local Cache Hydration + Parallel Cloud Sync
  useEffect(() => {
    testFirestoreConnection();
    const authSafetyTimer = setTimeout(() => {
      setIsAuthChecking(false);
    }, 2000);

    const unsubscribe = listenToAuthChanges(async (profile) => {
      clearTimeout(authSafetyTimer);
      setUser(profile);
      setIsAuthChecking(false);
      if (profile?.uid) {
        const cachedSaved = getCachedSavedQuizzes(profile.uid);
        if (cachedSaved.length > 0) setSavedQuizzesCount(cachedSaved.length);
        const cachedHist = getCachedUserHistory(profile.uid);
        if (cachedHist.length > 0) setHistory(cachedHist);

        try {
          const [list, cloudHistory] = await Promise.all([
            fetchUserSavedQuizzes(profile.uid),
            fetchUserQuizHistory(profile.uid),
          ]);
          setSavedQuizzesCount(list.length);
          if (cloudHistory && cloudHistory.length > 0) {
            setHistory(cloudHistory);
          }
        } catch (e) {
          console.warn('Could not sync user cloud data:', e);
        }
      } else {
        setSavedQuizzesCount(0);
      }
    });
    return () => {
      clearTimeout(authSafetyTimer);
      unsubscribe();
    };
  }, []);

  // Automatic monthly Class 9-12 NCERT catalog freshness check (runs silently after initial paint)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      ensureMonthlyCatalogueAutoSync().catch(() => {});
    }, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  // Check URL parameters for shared quiz link on load
  useEffect(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const urlQuizId = searchParams.get('quizId') || searchParams.get('quiz') || searchParams.get('share') || searchParams.get('id');
      
      let hashQuizId: string | null = null;
      if (window.location.hash.startsWith('#quiz=')) {
        hashQuizId = window.location.hash.replace('#quiz=', '');
      } else if (window.location.hash.startsWith('#quizId=')) {
        hashQuizId = window.location.hash.replace('#quizId=', '');
      } else if (window.location.hash.startsWith('#/quiz/')) {
        hashQuizId = window.location.hash.replace('#/quiz/', '');
      }

      let pathQuizId: string | null = null;
      const pathParts = window.location.pathname.split('/');
      const quizIndex = pathParts.findIndex(p => p.toLowerCase() === 'quiz' || p.toLowerCase() === 'challenge');
      if (quizIndex !== -1 && pathParts[quizIndex + 1]) {
        pathQuizId = pathParts[quizIndex + 1];
      }

      const detectedId = urlQuizId || hashQuizId || pathQuizId;
      if (detectedId) {
        setSharedQuizId(detectedId);
        setView(AppState.SHARED_PREVIEW);
      }
    } catch (e) {
      console.warn('URL parsing error:', e);
    }
  }, []);

  // Sync browser URL with application state for multi-page crawlable navigation
  useEffect(() => {
    const handlePopState = () => {
      const searchParams = new URLSearchParams(window.location.search);
      const urlQuizId = searchParams.get('quizId') || searchParams.get('quiz') || searchParams.get('share');
      if (urlQuizId) {
        setSharedQuizId(urlQuizId);
        setView(AppState.SHARED_PREVIEW);
        setShowLoginScreen(false);
        return;
      }

      const path = window.location.pathname.toLowerCase();
      if (path.includes('/login')) {
        setPageAnimClass('anim-page-forward');
        setShowLoginScreen(true);
      } else if (path.includes('/class-9-12')) {
        setPageAnimClass('anim-page-scale');
        setShowLoginScreen(false);
        setView(AppState.SENIOR_SYLLABUS);
      } else if (path.includes('/curriculum')) {
        setPageAnimClass('anim-page-scale');
        setShowLoginScreen(false);
        setView(AppState.CURRICULUM);
      } else if (path.includes('/results') || path.includes('/result')) {
        setPageAnimClass('anim-page-scale');
        setShowLoginScreen(false);
        setActiveQuestionDiscussion(null);
        setView(AppState.RESULTS);
      } else if (path.includes('/guide')) {
        setIsDocumentationModalOpen(true);
      } else if (path.includes('/leaderboard')) {
        setPageAnimClass('anim-page-scale');
        setShowLoginScreen(false);
        setView(AppState.LEADERBOARD);
      } else if (path.includes('/history')) {
        setPageAnimClass('anim-page-scale');
        setShowLoginScreen(false);
        setView(AppState.HISTORY);
      } else if (path.includes('/vault')) {
        setPageAnimClass('anim-page-scale');
        setShowLoginScreen(false);
        setView(AppState.SAVED_QUIZZES);
      } else if (path.includes('/chat')) {
        setPageAnimClass('anim-page-scale');
        setShowLoginScreen(false);
        setView(AppState.CHAT);
      } else if (path.includes('/game')) {
        setPageAnimClass('anim-page-scale');
        setShowLoginScreen(false);
        setView(AppState.GAME);
      } else if (path.includes('/settings')) {
        setPageAnimClass('anim-page-scale');
        setShowLoginScreen(false);
        setView(AppState.SETTINGS);
      } else if (path.includes('/setup')) {
        setPageAnimClass('anim-page-scale');
        setShowLoginScreen(false);
        setView(AppState.SETUP);
      } else {
        setPageAnimClass('anim-page-backward');
        setShowLoginScreen(false);
        setView(AppState.HOME);
        setIsDocumentationModalOpen(false);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Sync history to local storage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch (e) {
      console.warn('Failed to persist history to localStorage', e);
    }
  }, [history]);

  const changeView = (newView: AppState, forceDirection?: 'forward' | 'backward' | 'scale') => {
    const fromRank = showLoginScreen ? 1 : (VIEW_ORDER[view] ?? 0);
    const toRank = VIEW_ORDER[newView] ?? 0;

    if (forceDirection) {
      setPageAnimClass(
        forceDirection === 'forward'
          ? 'anim-page-forward'
          : forceDirection === 'backward'
            ? 'anim-page-backward'
            : 'anim-page-scale'
      );
    } else if (newView === AppState.LOADING || newView === AppState.RESULTS || newView === AppState.QUIZ) {
      setPageAnimClass('anim-page-scale');
    } else if (toRank > fromRank) {
      setPageAnimClass('anim-page-forward');
    } else if (toRank < fromRank) {
      setPageAnimClass('anim-page-backward');
    } else {
      setPageAnimClass('anim-page-scale');
    }

    setView(newView);
    if (newView !== view && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const getPathForView = (targetView: AppState): string => {
    switch (targetView) {
      case AppState.CURRICULUM:
        return '/curriculum';
      case AppState.SENIOR_SYLLABUS:
        return '/class-9-12';
      case AppState.RESULTS:
        return '/results';
      case AppState.LEADERBOARD:
        return '/leaderboard';
      case AppState.HISTORY:
        return '/history';
      case AppState.SAVED_QUIZZES:
        return '/vault';
      case AppState.CHAT:
        return '/chat';
      case AppState.GAME:
        return '/game';
      case AppState.SETTINGS:
        return '/settings';
      case AppState.SETUP:
        return '/setup';
      case AppState.HOME:
      default:
        return '/';
    }
  };

  const getViewShortLabel = (targetView: AppState): string => {
    switch (targetView) {
      case AppState.RESULTS:
        return 'Results';
      case AppState.CURRICULUM:
        return 'Curriculum';
      case AppState.SENIOR_SYLLABUS:
        return 'Class 9–12';
      case AppState.SAVED_QUIZZES:
        return 'Vault';
      case AppState.LEADERBOARD:
        return 'Leaderboard';
      case AppState.CHAT:
        return 'Study Chat';
      case AppState.GAME:
        return 'Grid Shift';
      case AppState.SETTINGS:
        return 'Settings';
      case AppState.HISTORY:
        return 'History';
      case AppState.SETUP:
        return 'Quiz Builder';
      case AppState.HOME:
      default:
        return user || isAdminUnlocked ? 'Dashboard' : 'Home';
    }
  };

  const pushHistoryView = (sourceView: AppState) => {
    const nonTrackable =
      sourceView === AppState.LOADING ||
      sourceView === AppState.QUIZ ||
      sourceView === AppState.ADMIN ||
      sourceView === AppState.MAINTENANCE ||
      sourceView === AppState.SHARED_PREVIEW;
    if (nonTrackable) return;
    setViewHistory((prev) =>
      prev[prev.length - 1] === sourceView ? prev : [...prev.slice(-19), sourceView]
    );
  };

  const navigateTo = (newView: AppState) => {
    if (newView !== AppState.CHAT) {
      setActiveQuestionDiscussion(null);
    }
    if (newView === AppState.HOME) {
      setViewHistory([]);
    } else if (newView !== view && !showLoginScreen) {
      pushHistoryView(view);
    }
    changeView(newView);
    setShowLoginScreen(false);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      const targetPath = getPathForView(newView);
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
    } catch {}
  };

  const handleGoBack = () => {
    const target = viewHistory.length > 0 ? viewHistory[viewHistory.length - 1] : AppState.HOME;
    setViewHistory((prev) => (prev.length > 0 ? prev.slice(0, -1) : []));
    if (target !== AppState.CHAT) {
      setActiveQuestionDiscussion(null);
    }
    setShowLoginScreen(false);
    setSharedQuizId(null);
    setError(null);
    changeView(target, 'backward');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      const targetPath = getPathForView(target);
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
    } catch {}
  };

  const goToLogin = () => {
    setPageAnimClass('anim-page-forward');
    setShowLoginScreen(true);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      if (window.location.pathname !== '/login') {
        window.history.pushState(null, '', '/login');
      }
    } catch {}
  };

  const backToHome = () => {
    setViewHistory([]);
    setShowLoginScreen(false);
    setSharedQuizId(null);
    setActiveQuestionDiscussion(null);
    changeView(AppState.HOME, 'backward');
    setError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      if (window.location.pathname !== '/') {
        window.history.pushState(null, '', '/');
      }
    } catch {}
  };

  const openDocs = () => {
    setIsDocumentationModalOpen(true);
    try {
      if (window.location.pathname !== '/guide') {
        window.history.pushState(null, '', '/guide');
      }
    } catch {}
  };

  const closeDocs = () => {
    setIsDocumentationModalOpen(false);
    try {
      if (window.location.pathname === '/guide') {
        window.history.pushState(null, '', '/');
      }
    } catch {}
  };

  // Google Sign In handler
  const handleSignIn = async () => {
    try {
      setError(null);
      const profile = await signInWithGoogle();
      if (!profile) {
        // User closed or dismissed the popup
        return;
      }
      setUser(profile);
      if (profile.uid) {
        const list = await fetchUserSavedQuizzes(profile.uid);
        setSavedQuizzesCount(list.length);
      }
      // If user does not have a custom username yet, prompt them to pick one
      if (!profile.hasCustomUsername) {
        setIsEditUsernameModalOpen(true);
      }
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        return;
      }
      console.error('Google Sign In failed:', err);
      setError(err.message || 'Could not sign in with Google. Please try again.');
    }
  };

  // Sign Out handler
  const handleSignOut = async () => {
    try {
      await signOutUser();
      setUser(null);
      setSavedQuizzesCount(0);
      setIsAdminUnlocked(false);
      setShowLoginScreen(false);
    } catch (err: any) {
      console.error('Sign Out error:', err);
    }
  };

  // Open Join Quiz Challenge from Code or Link
  const handleJoinChallenge = (quizId: string) => {
    setIsJoinModalOpen(false);
    setSharedQuizId(quizId);
    changeView(AppState.SHARED_PREVIEW, 'forward');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Cancel ongoing generation
  const handleCancelGeneration = () => {
    if (generationAbortRef.current) {
      generationAbortRef.current.abort();
      generationAbortRef.current = null;
    }
    if (viewHistory.length > 0) {
      handleGoBack();
    } else {
      changeView(AppState.SETUP, 'backward');
    }
  };

  // Redirect to Custom Quiz Creation Page (Notes / PDF / OCR)
  const handleOpenCustomQuiz = () => {
    if (!isAdminUnlocked && maintenanceConfig.features?.quiz_generation?.isUnderMaintenance) {
      setBlockedFeatureKey('quiz_generation');
      return;
    }
    setCurrentConfig({
      class: '',
      subject: '',
      topics: [],
      strength: 'Medium',
      quantity: 10,
      timeLimitMinutes: 0,
      syllabusYear: '2026-27',
      sourceType: 'notes'
    });
    navigateTo(AppState.SETUP);
  };

  // Start generating customized quiz questions (with automatic offline cached quiz fallback)
  const handleStartQuiz = async (config: QuizConfig) => {
    if (!isAdminUnlocked && maintenanceConfig.features?.quiz_generation?.isUnderMaintenance) {
      setBlockedFeatureKey('quiz_generation');
      return;
    }

    const launchOfflineFallback = (reasonMessage?: string): boolean => {
      const cachedSaved = user?.uid ? getCachedSavedQuizzes(user.uid) : [];
      const fallback = buildOfflineFallbackQuiz(config, history, cachedSaved);
      if (!fallback || fallback.questions.length === 0) {
        return false;
      }
      setCurrentConfig(fallback.effectiveConfig);
      setQuestions(fallback.questions);
      setUserAnswers(new Array(fallback.questions.length).fill(null));
      setTimeSpentSeconds(0);
      setError(reasonMessage || null);
      changeView(AppState.QUIZ, 'scale');
      return true;
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (launchOfflineFallback()) {
        return;
      }
      setError('You are currently offline and no cached quiz matched your selection. Open Cloud Vault or Curriculum to practice offline.');
      changeView(AppState.SAVED_QUIZZES, 'scale');
      return;
    }

    setCurrentConfig(config);
    setError(null);
    if (view !== AppState.RESULTS) {
      pushHistoryView(view);
    }
    changeView(AppState.LOADING, 'scale');

    if (generationAbortRef.current) {
      generationAbortRef.current.abort();
    }
    const abortController = new AbortController();
    generationAbortRef.current = abortController;

    try {
      const generated = await generateQuestions(config, abortController.signal);
      if (!generated || generated.length === 0) {
        throw new Error('No questions generated. Please try selecting different topics or check your network.');
      }
      generationAbortRef.current = null;
      saveQuizToOfflineBank(config, generated);
      setQuestions(generated);
      setUserAnswers(new Array(generated.length).fill(null));
      setTimeSpentSeconds(0);
      setActiveQuestionDiscussion(null);
      setSatisfiedQuestionIndices([]);
      setLastDiscussedQuestionIndex(null);
      changeView(AppState.QUIZ, 'scale');
    } catch (err: any) {
      if (generationAbortRef.current === abortController) {
        generationAbortRef.current = null;
      }
      if (abortController.signal.aborted || err.name === 'AbortError' || err.message?.includes('cancelled')) {
        console.log('Quiz generation cancelled by scholar');
        return;
      }

      const isNetworkIssue =
        (typeof navigator !== 'undefined' && !navigator.onLine) ||
        /failed to fetch|networkerror|network request failed|load failed|offline/i.test(String(err?.message || ''));

      if (isNetworkIssue && launchOfflineFallback()) {
        return;
      }

      console.error('Quiz Generation Error:', err);
      setError(err.message?.includes('API key') 
        ? 'Unable to generate questions at this moment. Please try again in a few moments or select a different topic.'
        : err.message || 'Unable to generate assessment. Please check your internet connection and try again.');
      setViewHistory((prev) => (prev[prev.length - 1] === AppState.SETUP ? prev.slice(0, -1) : prev));
      changeView(AppState.SETUP, 'backward');
    }
  };

  // Play pre-saved or cloud-saved quiz directly
  const handlePlaySavedQuiz = (config: QuizConfig, savedQuestions: Question[]) => {
    if (view === AppState.SAVED_QUIZZES) {
      pushHistoryView(view);
    }
    saveQuizToOfflineBank(config, savedQuestions);
    setCurrentConfig(config);
    setQuestions(savedQuestions);
    setUserAnswers(new Array(savedQuestions.length).fill(null));
    setTimeSpentSeconds(0);
    setActiveQuestionDiscussion(null);
    setSatisfiedQuestionIndices([]);
    setLastDiscussedQuestionIndex(null);
    changeView(AppState.QUIZ, 'forward');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Play a Shared Quiz Challenge
  const handlePlaySharedQuiz = (config: QuizConfig, sharedQuestions: Question[]) => {
    saveQuizToOfflineBank(config, sharedQuestions);
    setCurrentConfig(config);
    setQuestions(sharedQuestions);
    setUserAnswers(new Array(sharedQuestions.length).fill(null));
    setTimeSpentSeconds(0);
    setActiveQuestionDiscussion(null);
    setSatisfiedQuestionIndices([]);
    setLastDiscussedQuestionIndex(null);
    changeView(AppState.QUIZ, 'forward');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Complete Quiz & Record Results (Local + Cloud Firestore)
  const handleSubmitQuiz = (answers: (string | null)[], elapsedSeconds: number) => {
    setUserAnswers(answers);
    setTimeSpentSeconds(elapsedSeconds);
    setActiveQuestionDiscussion(null);
    setSatisfiedQuestionIndices([]);
    setLastDiscussedQuestionIndex(null);

    let rawScore = 0;
    questions.forEach((q, idx) => {
      if (answers[idx] && answers[idx]?.trim() === q.correctAnswer.trim()) {
        rawScore++;
      }
    });

    // Validate score and submission integrity (checks for impossible score overflow or bot speed anomalies)
    const integrityCheck = validateQuizSubmissionIntegrity(
      rawScore,
      questions.length,
      elapsedSeconds,
      questions.length,
      answers,
      user,
      currentConfig.subject
    );
    const score = integrityCheck.validatedScore;

    const newRecord: QuizResultRecord = {
      id: `record_${Date.now()}`,
      date: getISTDateString(),
      timestamp: Date.now(),
      timeIST: getISTTimeString(),
      config: currentConfig,
      score,
      total: questions.length,
      timeSpentSeconds: elapsedSeconds,
      questions,
      userAnswers: answers,
      sharedQuizId: sharedQuizId || undefined,
      subject: currentConfig.subject,
      class: currentConfig.class,
      topics: currentConfig.topics,
      strength: currentConfig.strength,
      userName: user?.displayName || undefined
    };

    // Save to local storage state & offline quiz bank
    saveQuizToOfflineBank(currentConfig, questions);
    setHistory(prev => [newRecord, ...prev.slice(0, 49)]); // Keep last 50

    // Save to Cloud Firestore (for both logged-in scholars and guest sessions)
    const currentUserId = user?.uid || (typeof window !== 'undefined' ? (localStorage.getItem('uquiz_client_uid') || (() => {
      const generated = 'guest_' + Math.random().toString(36).substring(2, 10);
      localStorage.setItem('uquiz_client_uid', generated);
      return generated;
    })()) : 'guest_scholar');

    saveQuizResultToCloud(currentUserId, newRecord, user).catch(err => {
      console.warn('Failed to sync quiz result to Firestore:', err);
    });

    changeView(AppState.RESULTS, 'scale');
    try {
      if (window.location.pathname !== '/results') {
        window.history.pushState(null, '', '/results');
      }
    } catch {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Retake with same config (generates fresh questions)
  const handleRetakeSame = () => {
    const { retryIncorrectQuestions: _ignored, ...baseConfig } = currentConfig;
    handleStartQuiz(baseConfig);
  };

  // Retake only missed questions
  const handleRetakeMissed = (missedQuestions: Question[]) => {
    setQuestions(missedQuestions);
    setUserAnswers(new Array(missedQuestions.length).fill(null));
    setTimeSpentSeconds(0);
    changeView(AppState.QUIZ, 'forward');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Generate a new targeted quiz containing only questions previously answered incorrectly
  const handleRetryIncorrect = (incorrectQuestions: RetryIncorrectQuestion[]) => {
    if (!incorrectQuestions || incorrectQuestions.length === 0) return;
    const { retryIncorrectQuestions: _ignored, ...baseConfig } = activeOrFallbackConfig;
    const retryConfig: QuizConfig = {
      ...baseConfig,
      quantity: incorrectQuestions.length,
      retryIncorrectQuestions: incorrectQuestions,
    };
    handleStartQuiz(retryConfig);
  };

  // Review a past quiz record from history
  const handleReviewRecord = (record: QuizResultRecord) => {
    pushHistoryView(view);
    setCurrentConfig(record.config);
    setQuestions(record.questions);
    setUserAnswers(record.userAnswers);
    setTimeSpentSeconds(record.timeSpentSeconds);
    setActiveQuestionDiscussion(null);
    setSatisfiedQuestionIndices([]);
    setLastDiscussedQuestionIndex(null);
    changeView(AppState.RESULTS, 'forward');
    try {
      if (window.location.pathname !== '/results') {
        window.history.pushState(null, '', '/results');
      }
    } catch {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Discuss a specific question from Results rationale section inside Study Chat
  const handleDiscussQuestion = (context: QuestionDiscussionContext) => {
    if (!isAdminUnlocked && maintenanceConfig.features?.ai_chat?.isUnderMaintenance) {
      setBlockedFeatureKey('ai_chat');
      return;
    }
    pushHistoryView(AppState.RESULTS);
    setActiveQuestionDiscussion(context);
    setLastDiscussedQuestionIndex(context.questionIndex);
    changeView(AppState.CHAT, 'forward');
    setError(null);
    try {
      if (window.location.pathname !== '/chat') {
        window.history.pushState(null, '', '/chat');
      }
    } catch {}
  };

  const handleMarkQuestionSatisfied = (questionIndex: number) => {
    setSatisfiedQuestionIndices((prev) =>
      prev.includes(questionIndex)
        ? prev.filter((idx) => idx !== questionIndex)
        : [...prev, questionIndex]
    );
  };

  const handleBackFromDiscussionToResults = () => {
    const targetIdx = activeQuestionDiscussion?.questionIndex ?? lastDiscussedQuestionIndex;
    setActiveQuestionDiscussion(null);
    setLastDiscussedQuestionIndex(targetIdx ?? null);
    setViewHistory((prev) => (prev[prev.length - 1] === AppState.RESULTS ? prev.slice(0, -1) : prev));
    changeView(AppState.RESULTS, 'backward');
    setError(null);
    try {
      if (window.location.pathname !== '/results') {
        window.history.pushState(null, '', '/results');
      }
    } catch {}
  };

  // Retake a past quiz record from history
  const handleRetakeRecord = (record: QuizResultRecord) => {
    handleStartQuiz(record.config);
  };

  // Clear local history
  const handleClearHistory = () => {
    if (window.confirm('Are you sure you want to clear your local assessment history?')) {
      setHistory([]);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (e) {
        // Safe fallback
      }
    }
  };

  // Curriculum setup shortcut
  const handleOpenCustomSetup = (cls?: string, sub?: string, year?: SyllabusYear) => {
    if (cls || sub || year) {
      setCurrentConfig(prev => ({
        ...prev,
        class: cls || prev.class,
        subject: sub || prev.subject,
        topics: [],
        syllabusYear: year || prev.syllabusYear || '2026-27',
      }));
    }
    navigateTo(AppState.SETUP);
  };

  // Admin PIN Success
  const handleAdminAuthSuccess = () => {
    setIsAdminUnlocked(true);
    setIsAdminAuthModalOpen(false);
    changeView(AppState.ADMIN, 'forward');
  };

  // If user is accessing Admin Panel
  const isViewingAdmin = view === AppState.ADMIN;

  // Active or Fallback Results for crawlable results page and direct navigation
  const activeOrFallbackConfig = questions.length > 0 
    ? currentConfig 
    : (history.length > 0 ? history[0].config : PRE_SAVED_BENCHMARK_QUIZZES[0].config);

  const activeOrFallbackQuestions = questions.length > 0 
    ? questions 
    : (history.length > 0 ? history[0].questions : PRE_SAVED_BENCHMARK_QUIZZES[0].questions);

  const activeOrFallbackUserAnswers = questions.length > 0 
    ? userAnswers 
    : (history.length > 0 ? history[0].userAnswers : [
        PRE_SAVED_BENCHMARK_QUIZZES[0].questions[0].correctAnswer,
        PRE_SAVED_BENCHMARK_QUIZZES[0].questions[1].correctAnswer,
        PRE_SAVED_BENCHMARK_QUIZZES[0].questions[2].options[0],
        PRE_SAVED_BENCHMARK_QUIZZES[0].questions[3].correctAnswer,
        PRE_SAVED_BENCHMARK_QUIZZES[0].questions[4].correctAnswer,
      ]);

  const activeOrFallbackTimeSpent = timeSpentSeconds > 0 
    ? timeSpentSeconds 
    : (history.length > 0 ? history[0].timeSpentSeconds : 144);

  // Immediate Zero-Flicker Initial Boot Loader:
  // Prevents any premature flash of Home or Login screens before maintenance/auth status is confirmed
  if (isMaintenanceChecking) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#07090E] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center space-y-4 px-4 font-sans selection:bg-emerald-500/20 selection:text-emerald-600 dark:selection:text-emerald-400">
        <img
          src="/uquiz-logo.jpg"
          alt="U Quiz Official Logo"
          referrerPolicy="no-referrer"
          className="w-16 h-16 rounded-2xl object-cover border border-emerald-500/40 shadow-lg"
        />
        <div className="text-center space-y-1">
          <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-wide">U-Quiz NCERT</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">Initializing assessment workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={view === AppState.CHAT ? "h-screen h-[100dvh] bg-white dark:bg-[#07090E] text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden selection:bg-emerald-500/20 selection:text-emerald-600 dark:selection:text-emerald-400" : "min-h-screen bg-white dark:bg-[#07090E] text-slate-900 dark:text-slate-100 flex flex-col justify-between selection:bg-emerald-500/20 selection:text-emerald-600 dark:selection:text-emerald-400"}>
      
      {/* Top Banner when Maintenance Mode is active and Admin is in bypass mode */}
      {maintenanceConfig.isActive && isAdminUnlocked && (
        <div className="bg-amber-600 px-3 sm:px-4 py-2 text-slate-950 text-xs font-bold flex flex-wrap items-center justify-between gap-2 sticky top-0 z-50 w-full overflow-hidden border-b border-amber-500">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-slate-950 shrink-0" />
            <span className="break-words leading-tight">MAINTENANCE ACTIVE &middot; Public access paused (Admin Bypass Mode)</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {view !== AppState.ADMIN && (
              <button
                onClick={() => changeView(AppState.ADMIN, 'forward')}
                className="px-2.5 py-1 rounded-md bg-slate-950 hover:bg-slate-900 text-white text-[11px] font-mono transition-colors cursor-pointer border border-slate-800 flex items-center gap-1"
              >
                <ShieldCheck className="w-3 h-3 text-amber-300" />
                <span>Admin Dashboard</span>
              </button>
            )}
            <button
              onClick={() => {
                setIsAdminUnlocked(false);
                changeView(AppState.HOME, 'backward');
              }}
              className="px-2.5 py-1 rounded-md bg-rose-700 hover:bg-rose-600 text-white text-[11px] font-mono transition-colors cursor-pointer border border-rose-500/40"
            >
              Lock & Exit Bypass
            </button>
          </div>
        </div>
      )}

      {/* If Maintenance mode is active and user is NOT an unlocked admin, show Maintenance screen */}
      {maintenanceConfig.isActive && !isAdminUnlocked ? (
        <MaintenanceView
          config={maintenanceConfig}
          onOpenAdminAuth={() => setIsAdminAuthModalOpen(true)}
        />
      ) : (
        <>
          {/* Top Navigation Bar - Hidden on Chat, Quiz Loading, and Account Loading screens */}
          {view !== AppState.CHAT && view !== AppState.LOADING && !isAuthChecking && (
            <>
              <Navbar
                currentView={view}
                onNavigate={(targetView) => {
                  navigateTo(targetView);
                }}
                onBack={handleGoBack}
                backLabel={viewHistory.length > 0 ? getViewShortLabel(viewHistory[viewHistory.length - 1]) : undefined}
                isOnline={isOnline}
                historyCount={history.length}
                savedQuizzesCount={savedQuizzesCount}
                user={user}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                onOpenJoinModal={() => setIsJoinModalOpen(true)}
                onOpenAdminAuth={() => setIsAdminAuthModalOpen(true)}
                onOpenAttendance={() => setIsAttendanceModalOpen(true)}
                onOpenFeedback={() => setIsFeedbackModalOpen(true)}
                onOpenDocs={openDocs}
                onOpenEditUsername={() => setIsEditUsernameModalOpen(true)}
                isAdminUnlocked={isAdminUnlocked}
                isLoginScreen={!user && !isAdminUnlocked && showLoginScreen}
                onGoToLogin={goToLogin}
                maintenanceConfig={maintenanceConfig}
                onFeatureBlocked={(featureKey) => setBlockedFeatureKey(featureKey)}
              />

              <OfflineIndicator
                isOnline={isOnline}
                cachedQuestionCount={getOfflineAvailableQuestionCount(history)}
                onStartOfflinePractice={() => {
                  if (user || isAdminUnlocked) {
                    navigateTo(AppState.SAVED_QUIZZES);
                  } else {
                    navigateTo(AppState.CURRICULUM);
                  }
                }}
              />
            </>
          )}

          {/* Dismissable Global Error Toast */}
          {error && (
            <div className="max-w-4xl mx-auto px-3 sm:px-6 pt-3 w-full anim-slide-down">
              <div className="p-3.5 sm:p-4 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-start sm:items-center justify-between gap-3 w-full overflow-hidden">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                  <AlertCircle className="w-5 h-5 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
                  <span className="text-xs sm:text-sm font-medium break-words leading-snug">{error}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <CopyErrorButton compact errorText={error} />
                  <button
                    onClick={() => setError(null)}
                    className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-500 dark:text-rose-400 transition-colors cursor-pointer"
                    aria-label="Dismiss error"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Main View Router with Smooth Directional Page Transitions */}
          <main
            className={
              view === AppState.CHAT
                ? 'flex-1 min-h-0 flex flex-col overflow-hidden'
                : isAuthChecking
                  ? 'flex-1'
                  : view === AppState.LOADING || view === AppState.QUIZ || view === AppState.SHARED_PREVIEW
                    ? 'flex-1 pb-8'
                    : 'flex-1 pb-28'
            }
          >
            <div
              key={
                isViewingAdmin
                  ? 'admin'
                  : isAuthChecking
                    ? 'auth-checking'
                    : !user && !isAdminUnlocked
                      ? showLoginScreen
                        ? 'login'
                        : view === AppState.SHARED_PREVIEW && sharedQuizId
                          ? `shared-guest-${sharedQuizId}`
                          : `guest-${view}`
                      : `auth-${view}${view === AppState.SHARED_PREVIEW ? `-${sharedQuizId || ''}` : ''}`
              }
              className={`${pageAnimClass} ${view === AppState.CHAT ? 'flex-1 min-h-0 flex flex-col overflow-hidden' : 'w-full'}`}
            >
            {/* Admin View is accessible ONLY when unlocked via fresh PIN */}
            {isViewingAdmin ? (
              <AdminView 
                onExitAdmin={() => {
                  setIsAdminUnlocked(false);
                  navigateTo(AppState.HOME);
                }} 
                onEnterMainWebsite={() => {
                  navigateTo(AppState.HOME);
                }}
                onOpenDocs={openDocs}
              />
            ) : isAuthChecking ? (
              <div className="min-h-screen flex flex-col items-center justify-center space-y-4 px-4">
                <img
                  src="/uquiz-logo.jpg"
                  alt="U Quiz Official Logo"
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover border border-emerald-500/40 shadow-lg"
                />
                <div className="text-center space-y-1">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-wide">Authenticating Account</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">Securing NCERT assessment workspace...</p>
                </div>
              </div>
            ) : !user && !isAdminUnlocked ? (
              (view === AppState.SHARED_PREVIEW && sharedQuizId) ? (
                /* Unauthenticated / New User Visiting Shared Quiz Link: "To take this quiz, login" */
                <SharedPreviewView
                  quizId={sharedQuizId}
                  user={user}
                  onSignIn={handleSignIn}
                  onPlayQuiz={handlePlaySharedQuiz}
                  onBackHome={backToHome}
                />
              ) : showLoginScreen ? (
                /* Dedicated Login Screen with Top Bar Options Removed */
                <LoginView
                  onSignIn={handleSignIn}
                  onOpenAdminAuth={() => setIsAdminAuthModalOpen(true)}
                  onBackToHome={backToHome}
                  error={error}
                />
              ) : view === AppState.CURRICULUM ? (
                /* Crawlable & Accessible NCERT Curriculum Directory */
                <CurriculumView
                  onStartChapterQuiz={(config) => {
                    setCurrentConfig(config);
                    goToLogin();
                  }}
                  onOpenCustomSetup={() => goToLogin()}
                  onOpenSeniorSyllabus={() => navigateTo(AppState.SENIOR_SYLLABUS)}
                  onBackHome={handleGoBack}
                  backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                />
              ) : view === AppState.SENIOR_SYLLABUS ? (
                /* Dedicated Class 9 to 12 Verified Syllabus Section */
                <Class9To12CatalogueView
                  onStartChapterQuiz={(config) => {
                    setCurrentConfig(config);
                    goToLogin();
                  }}
                  onOpenGeneralCurriculum={() => navigateTo(AppState.CURRICULUM)}
                  onBackHome={handleGoBack}
                  backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                />
              ) : view === AppState.LEADERBOARD ? (
                /* Crawlable Academic Leaderboard & Hall of Fame */
                <LeaderboardView
                  user={user}
                  onNavigate={navigateTo}
                  onStartQuiz={goToLogin}
                  onSignIn={goToLogin}
                  onBackHome={handleGoBack}
                  backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                />
              ) : view === AppState.CHAT ? (
                <ChatView
                  user={user}
                  isAdmin={isAdminUnlocked || Boolean(user?.isAdmin)}
                  onSignIn={handleSignIn}
                  initialTab={activeQuestionDiscussion ? 'gemini' : undefined}
                  onBackHome={handleGoBack}
                  backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                  onOpenEditUsername={() => setIsEditUsernameModalOpen(true)}
                  onStartQuiz={handleStartQuiz}
                  onFeatureBlocked={(key) => setBlockedFeatureKey(key)}
                  maintenanceConfig={maintenanceConfig}
                  isAdminUnlocked={isAdminUnlocked}
                  questionDiscussion={activeQuestionDiscussion}
                  isQuestionSatisfied={
                    activeQuestionDiscussion
                      ? satisfiedQuestionIndices.includes(activeQuestionDiscussion.questionIndex)
                      : false
                  }
                  onMarkQuestionSatisfied={handleMarkQuestionSatisfied}
                  onBackToResults={handleBackFromDiscussionToResults}
                  onNavigateView={navigateTo}
                />
              ) : view === AppState.GAME ? (
                <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={handleGoBack}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#0D1117] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Back</span>
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Gamepad2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          <h1 className="text-lg sm:text-xl font-extrabold font-display text-slate-900 dark:text-white truncate">
                            Grid Shift Arcade
                          </h1>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          Permanent endless tactical grid game — play anytime
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={openDocs}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#0D1117] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Manual</span>
                    </button>
                  </div>
                  <InfiniteGridGame />
                </div>
              ) : view === AppState.SETTINGS ? (
                <SettingsView
                  user={user}
                  isAdminUnlocked={isAdminUnlocked}
                  savedQuizzesCount={savedQuizzesCount}
                  historyCount={history.length}
                  onNavigate={navigateTo}
                  onBack={handleGoBack}
                  backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                  onSignIn={handleSignIn}
                  onSignOut={handleSignOut}
                  onOpenDocs={openDocs}
                  onOpenFeedback={() => setIsFeedbackModalOpen(true)}
                  onOpenAdminAuth={() => setIsAdminAuthModalOpen(true)}
                  onOpenAttendance={() => setIsAttendanceModalOpen(true)}
                  onOpenEditUsername={() => setIsEditUsernameModalOpen(true)}
                />
              ) : view === AppState.RESULTS ? (
                /* Dedicated Crawlable NCERT Results & Rationale Solution View */
                <ResultsView
                  config={activeOrFallbackConfig}
                  questions={activeOrFallbackQuestions}
                  userAnswers={activeOrFallbackUserAnswers}
                  timeSpentSeconds={activeOrFallbackTimeSpent}
                  user={user}
                  history={history}
                  maintenanceConfig={maintenanceConfig}
                  onRetakeSame={() => goToLogin()}
                  onRetakeMissed={() => goToLogin()}
                  onRetryIncorrect={() => goToLogin()}
                  onNewQuiz={() => goToLogin()}
                  onNavigateCurriculum={() => navigateTo(AppState.CURRICULUM)}
                  onNavigateLeaderboard={() => navigateTo(AppState.LEADERBOARD)}
                  onSignIn={goToLogin}
                  onBackHome={handleGoBack}
                  backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                  onDiscussQuestion={handleDiscussQuestion}
                  satisfiedQuestionIndices={satisfiedQuestionIndices}
                  scrollToQuestionIndex={lastDiscussedQuestionIndex}
                />
              ) : (
                /* Home Screen with Rich App Description, Curriculum Highlights & Take to Login CTA */
                <LandingHomeView
                  onTakeToLogin={goToLogin}
                  onOpenDocs={openDocs}
                  onOpenSeniorSyllabus={() => navigateTo(AppState.SENIOR_SYLLABUS)}
                  onOpenGame={() => navigateTo(AppState.GAME)}
                  onOpenAdminAuth={() => setIsAdminAuthModalOpen(true)}
                />
              )
            ) : (
              <>
                {view === AppState.HOME && (
                  <HomeView
                    onStartQuizConfig={handleStartQuiz}
                    onNavigate={navigateTo}
                    onOpenCustomQuiz={handleOpenCustomQuiz}
                    recentHistory={history}
                  />
                )}

                {view === AppState.SETUP && (
                  <SetupView
                    initialConfig={currentConfig}
                    onGenerateQuiz={handleStartQuiz}
                    onCancel={handleGoBack}
                    backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                    maintenanceConfig={maintenanceConfig}
                    onFeatureBlocked={(key) => setBlockedFeatureKey(key)}
                    isAdminUnlocked={isAdminUnlocked}
                    user={user}
                  />
                )}

                {view === AppState.SAVED_QUIZZES && (
                  <SavedQuizzesView
                    user={user}
                    onPlayQuiz={handlePlaySavedQuiz}
                    onNewQuiz={() => navigateTo(AppState.SETUP)}
                    onBackHome={handleGoBack}
                    backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                  />
                )}

                {view === AppState.LOADING && (
                  <LoadingView
                    config={currentConfig}
                    onCancel={handleCancelGeneration}
                  />
                )}

                {view === AppState.QUIZ && questions.length > 0 && (
                  <QuizView
                    config={currentConfig}
                    questions={questions}
                    user={user}
                    onSubmitQuiz={handleSubmitQuiz}
                    onQuitQuiz={backToHome}
                  />
                )}

                {view === AppState.RESULTS && (
                  <ResultsView
                    config={activeOrFallbackConfig}
                    questions={activeOrFallbackQuestions}
                    userAnswers={activeOrFallbackUserAnswers}
                    timeSpentSeconds={activeOrFallbackTimeSpent}
                    user={user}
                    history={history}
                    maintenanceConfig={maintenanceConfig}
                    onRetakeSame={handleRetakeSame}
                    onRetakeMissed={handleRetakeMissed}
                    onRetryIncorrect={handleRetryIncorrect}
                    onNewQuiz={() => navigateTo(AppState.SETUP)}
                    onNavigateCurriculum={() => navigateTo(AppState.CURRICULUM)}
                    onNavigateLeaderboard={() => navigateTo(AppState.LEADERBOARD)}
                    onSignIn={handleSignIn}
                    onBackHome={handleGoBack}
                    backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                    onDiscussQuestion={handleDiscussQuestion}
                    satisfiedQuestionIndices={satisfiedQuestionIndices}
                    scrollToQuestionIndex={lastDiscussedQuestionIndex}
                  />
                )}

                {view === AppState.CURRICULUM && (
                  <CurriculumView
                    onStartChapterQuiz={handleStartQuiz}
                    onOpenCustomSetup={handleOpenCustomSetup}
                    onOpenSeniorSyllabus={() => navigateTo(AppState.SENIOR_SYLLABUS)}
                    onBackHome={handleGoBack}
                    backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                  />
                )}

                {view === AppState.SENIOR_SYLLABUS && (
                  <Class9To12CatalogueView
                    onStartChapterQuiz={handleStartQuiz}
                    onOpenGeneralCurriculum={() => navigateTo(AppState.CURRICULUM)}
                    onBackHome={handleGoBack}
                    backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                  />
                )}

                {view === AppState.HISTORY && (
                  <HistoryView
                    history={history}
                    user={user}
                    onReviewRecord={handleReviewRecord}
                    onRetakeRecord={handleRetakeRecord}
                    onClearHistory={handleClearHistory}
                    onNewQuiz={() => navigateTo(AppState.SETUP)}
                    onSignIn={handleSignIn}
                    onBackHome={handleGoBack}
                    backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                  />
                )}

                {view === AppState.LEADERBOARD && (
                  <LeaderboardView
                    user={user}
                    onNavigate={navigateTo}
                    onStartQuiz={() => navigateTo(AppState.SETUP)}
                    onSignIn={handleSignIn}
                    onBackHome={handleGoBack}
                    backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                  />
                )}

                {view === AppState.CHAT && (
                  <ChatView
                    user={user}
                    isAdmin={isAdminUnlocked || Boolean(user?.isAdmin)}
                    onSignIn={handleSignIn}
                    initialTab={activeQuestionDiscussion ? 'gemini' : undefined}
                    onBackHome={handleGoBack}
                    backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                    onOpenEditUsername={() => setIsEditUsernameModalOpen(true)}
                    onStartQuiz={handleStartQuiz}
                    onFeatureBlocked={(key) => setBlockedFeatureKey(key)}
                    maintenanceConfig={maintenanceConfig}
                    isAdminUnlocked={isAdminUnlocked}
                    questionDiscussion={activeQuestionDiscussion}
                    isQuestionSatisfied={
                      activeQuestionDiscussion
                        ? satisfiedQuestionIndices.includes(activeQuestionDiscussion.questionIndex)
                        : false
                    }
                    onMarkQuestionSatisfied={handleMarkQuestionSatisfied}
                    onBackToResults={handleBackFromDiscussionToResults}
                    onNavigateView={navigateTo}
                  />
                )}

                {view === AppState.GAME && (
                  <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={handleGoBack}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#0D1117] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Back</span>
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Gamepad2 className="w-4 h-4 text-emerald-500 shrink-0" />
                            <h1 className="text-lg sm:text-xl font-extrabold font-display text-slate-900 dark:text-white truncate">
                              Grid Shift Arcade
                            </h1>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            Permanent endless tactical grid game — play anytime
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={openDocs}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#0D1117] dark:hover:bg-[#111722] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Manual</span>
                      </button>
                    </div>
                    <InfiniteGridGame />
                  </div>
                )}

                {view === AppState.SETTINGS && (
                  <SettingsView
                    user={user}
                    isAdminUnlocked={isAdminUnlocked}
                    savedQuizzesCount={savedQuizzesCount}
                    historyCount={history.length}
                    onNavigate={navigateTo}
                    onBack={handleGoBack}
                    backLabel={viewHistory.length > 0 ? `Back to ${getViewShortLabel(viewHistory[viewHistory.length - 1])}` : undefined}
                    onSignIn={handleSignIn}
                    onSignOut={handleSignOut}
                    onOpenDocs={openDocs}
                    onOpenFeedback={() => setIsFeedbackModalOpen(true)}
                    onOpenAdminAuth={() => setIsAdminAuthModalOpen(true)}
                    onOpenAttendance={() => setIsAttendanceModalOpen(true)}
                    onOpenEditUsername={() => setIsEditUsernameModalOpen(true)}
                  />
                )}

                {view === AppState.SHARED_PREVIEW && sharedQuizId && (
                  <SharedPreviewView
                    quizId={sharedQuizId}
                    user={user}
                    onSignIn={handleSignIn}
                    onPlayQuiz={handlePlaySharedQuiz}
                    onBackHome={backToHome}
                  />
                )}
              </>
            )}

            </div>
          </main>

          {/* Global Footer - Rendered strictly on the Home screen when not loading */}
          {!isAuthChecking && view === AppState.HOME && (
            <div className="anim-tab-content">
              <Footer 
                onNavigate={navigateTo} 
                onOpenCustomQuiz={handleOpenCustomQuiz}
              />
            </div>
          )}
        </>
      )}

      {/* Join Quiz Challenge Modal */}
      {isJoinModalOpen && (
        <ModalPortal>
          <JoinQuizModal
            onJoinQuiz={handleJoinChallenge}
            onClose={() => setIsJoinModalOpen(false)}
          />
        </ModalPortal>
      )}

      {/* Admin Authentication Modal */}
      {isAdminAuthModalOpen && (
        <ModalPortal>
          <AdminAuthModal
            user={user}
            onSuccess={handleAdminAuthSuccess}
            onClose={() => setIsAdminAuthModalOpen(false)}
          />
        </ModalPortal>
      )}

      {/* User Attendance & Streak Modal */}
      {isAttendanceModalOpen && (
        <ModalPortal>
          <AttendanceModal
            user={user}
            isOpen={isAttendanceModalOpen}
            onClose={() => setIsAttendanceModalOpen(false)}
            onSignIn={handleSignIn}
          />
        </ModalPortal>
      )}

      {/* User Bug Report & Feedback Modal */}
      {isFeedbackModalOpen && (
        <ModalPortal>
          <FeedbackModal
            user={user}
            isOpen={isFeedbackModalOpen}
            onClose={() => setIsFeedbackModalOpen(false)}
            onSignIn={handleSignIn}
          />
        </ModalPortal>
      )}

      {/* Custom Scholar Handle / Username Modal */}
      {isEditUsernameModalOpen && (
        <ModalPortal>
          <EditUsernameModal
            user={user}
            isOpen={isEditUsernameModalOpen}
            onClose={() => setIsEditUsernameModalOpen(false)}
            onUsernameUpdated={(newUsername) => {
              setUser((prev) => prev ? { ...prev, username: newUsername, usernameLower: newUsername.toLowerCase(), hasCustomUsername: true } : null);
            }}
          />
        </ModalPortal>
      )}

      {/* Platform Manual & Documentation Modal */}
      {isDocumentationModalOpen && (
        <ModalPortal>
          <DocumentationModal
            isOpen={isDocumentationModalOpen}
            onClose={closeDocs}
            isAdmin={isAdminUnlocked}
          />
        </ModalPortal>
      )}

      {/* Granular Feature / Module Maintenance Modal */}
      {blockedFeatureKey && (
        <ModalPortal>
          <FeatureMaintenanceModal
            isOpen={!!blockedFeatureKey}
            featureKey={blockedFeatureKey}
            maintenanceConfig={maintenanceConfig}
            isAdminUnlocked={isAdminUnlocked}
            onClose={() => setBlockedFeatureKey(null)}
            onAdminBypass={() => setBlockedFeatureKey(null)}
          />
        </ModalPortal>
      )}

    </div>
  );
}

