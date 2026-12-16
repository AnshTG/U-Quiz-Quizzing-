import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  getAdditionalUserInfo,
  signOut, 
  onAuthStateChanged,
  User 
} from 'firebase/auth';
import { 
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  getDocFromCache,
  getDocsFromCache,
  getDocFromServer,
  disableNetwork,
  enableNetwork,
  Firestore,
  DocumentReference,
  DocumentSnapshot,
  Query,
  QuerySnapshot,
  DocumentData,
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  collectionGroup,
  getDocs, 
  query, 
  orderBy, 
  limit, 
  deleteDoc,
  updateDoc,
  increment,
  onSnapshot,
  where,
  writeBatch,
  Unsubscribe
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { 
  QuizResultRecord, 
  SharedQuiz, 
  UserProfile, 
  QuizConfig, 
  Question, 
  SavedQuizRecord, 
  LeaderboardUser,
  AttendanceRecord,
  ChatMessage,
  ChatReplyQuote,
  P2PConversation,
  P2PMessage,
  P2PParticipant,
  MaintenanceConfig,
  FeatureKey,
  AdminUserQuizEntry,
  UserFeedback,
  FeedbackCategory,
  FeedbackSeverity,
  FeedbackStatus,
  SecurityIncident,
  SecurityIncidentType,
  SecuritySeverity,
  SecurityStatus
} from '../types';

// Initialize Firebase App
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Initialize Auth & Firestore with Persistent IndexedDB Multi-Tab Local Cache
export const auth = getAuth(app);

function initPersistentFirestore(): Firestore {
  const dbId = firebaseConfig.firestoreDatabaseId;
  const settings = {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    // Prevents 10s WebChannel stream stalls/unavailable errors behind mobile proxies and iframes
    experimentalForceLongPolling: true,
  };
  try {
    return dbId
      ? initializeFirestore(app, settings, dbId)
      : initializeFirestore(app, settings);
  } catch {
    // Fallback if instance was already initialized (e.g., module reload)
    return dbId ? getFirestore(app, dbId) : getFirestore(app);
  }
}

export const db: Firestore = initPersistentFirestore();

// Keep Firestore network state synced with browser connectivity to avoid retry timeouts when offline
if (typeof window !== 'undefined') {
  if (!navigator.onLine) {
    disableNetwork(db).catch(() => {});
  }
  window.addEventListener('offline', () => {
    disableNetwork(db).catch(() => {});
  });
  window.addEventListener('online', () => {
    enableNetwork(db).catch(() => {});
  });
}

// Standardized Firestore Security & Permission Diagnostic Helper
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  rethrow: boolean = false
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn('Firestore Operation Notice:', JSON.stringify(errInfo));
  if (rethrow) {
    throw new Error(JSON.stringify(errInfo));
  }
  return errInfo;
}

// Startup connectivity probe against Firestore backend (non-blocking)
let connectionTested = false;
export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore client is currently operating in offline cache mode.');
    }
  }
}

// Fast Cache-First + Stale-While-Revalidate (SWR) Firestore Helpers
const swrRefreshTimestamps = new Map<string, number>();
const SWR_THROTTLE_MS = 12000;

async function fastGetDoc<T = DocumentData>(
  docRef: DocumentReference<T>
): Promise<DocumentSnapshot<T>> {
  try {
    const cachedSnap = await getDocFromCache(docRef);
    if (cachedSnap.exists()) {
      const key = docRef.path;
      const last = swrRefreshTimestamps.get(key) || 0;
      if (Date.now() - last > SWR_THROTTLE_MS) {
        swrRefreshTimestamps.set(key, Date.now());
        getDoc(docRef).catch(() => {});
      }
      return cachedSnap;
    }
  } catch {
    // Cache miss or unavailable — read from server cleanly
  }
  return getDoc(docRef);
}

async function fastGetDocs<T = DocumentData>(
  q: Query<T>,
  swrKey?: string
): Promise<QuerySnapshot<T>> {
  try {
    const cachedSnap = await getDocsFromCache(q);
    if (!cachedSnap.empty) {
      const key = swrKey || 'query_' + cachedSnap.query.type;
      const last = swrRefreshTimestamps.get(key) || 0;
      if (Date.now() - last > SWR_THROTTLE_MS) {
        swrRefreshTimestamps.set(key, Date.now());
        getDocs(q).catch(() => {});
      }
      return cachedSnap;
    }
  } catch {
    // Cache miss — read from server cleanly
  }
  return getDocs(q);
}

// Lightweight localStorage SWR Cache Helpers for Instant 0ms UI Hydration
function readLocalCache<T>(key: string, maxAgeMs: number = 24 * 3600 * 1000): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; data?: T };
    if (!parsed || typeof parsed.ts !== 'number' || parsed.data === undefined) return null;
    if (Date.now() - parsed.ts > maxAgeMs) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeLocalCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify({ ts: Date.now(), data });
    if (serialized.length < 400000) {
      localStorage.setItem(key, serialized);
    }
  } catch {
    // ignore storage quota limits
  }
}

export const getCachedUserHistory = (userId?: string | null): QuizResultRecord[] => {
  if (!userId) return [];
  return readLocalCache<QuizResultRecord[]>(`uquiz_swr_hist_${userId}`) || [];
};

export const getCachedSavedQuizzes = (userId?: string | null): SavedQuizRecord[] => {
  if (!userId) return [];
  return readLocalCache<SavedQuizRecord[]>(`uquiz_swr_saved_${userId}`) || [];
};

export const getCachedLeaderboard = (
  sortBy: 'score' | 'quizzes' | 'accuracy' = 'score'
): LeaderboardResult | null => {
  return readLocalCache<LeaderboardResult>(`uquiz_swr_lb_${sortBy}`);
};

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

export const MAX_CLOUD_QUIZZES_LIMIT = 10;

// Helper to detect Firestore FieldValue transforms (increment, serverTimestamp, etc.)
export const isFirestoreFieldValue = (val: any): boolean => {
  if (!val || typeof val !== 'object') return false;
  return Boolean(
    val._methodName || 
    val._delegate || 
    val.constructor?.name === 'FieldValue' || 
    val.constructor?.name === 'NumericIncrementTransform' ||
    val.constructor?.name === 'ServerTimestampTransform'
  );
};

// Helper to safely extract numeric values even from corrupted serialized increment objects
export const extractNumericStat = (val: any, fallback = 0): number => {
  if (typeof val === 'number') {
    return isNaN(val) ? fallback : val;
  }
  if (typeof val === 'string') {
    const parsed = parseFloat(val);
    return isNaN(parsed) ? fallback : parsed;
  }
  if (val && typeof val === 'object') {
    if (typeof val.ar === 'number') return val.ar;
    if (Array.isArray(val.ar) && typeof val.ar[0] === 'number') return val.ar[0];
    if (typeof val._operand === 'number') return val._operand;
    if (typeof val.value === 'number') return val.value;
  }
  return fallback;
};

// Helper to deeply sanitize objects for Firestore (removes undefined fields and replaces with null or deletes them)
export const sanitizeForFirestore = (obj: any): any => {
  if (obj === undefined) {
    return null;
  }
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  // CRITICAL: Preserve Firestore FieldValue transforms intact!
  if (isFirestoreFieldValue(obj)) {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeForFirestore(item));
  }
  if (obj instanceof Date) {
    return obj.toISOString();
  }
  const cleaned: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      cleaned[key] = sanitizeForFirestore(val);
    } else {
      cleaned[key] = null;
    }
  }
  return cleaned;
};

/**
 * Strips heavy inline base64 blobs from QuizConfig and Question visual attachments before writing to Firestore (<1MB doc limit).
 * Preserves verified internet image URLs and relative proxy URLs.
 */
export const stripHeavyImagesForFirestore = (
  config?: QuizConfig,
  questions?: Question[]
): { safeConfig?: QuizConfig; safeQuestions?: Question[] } => {
  let safeConfig: QuizConfig | undefined = undefined;
  if (config) {
    safeConfig = { ...config };
    delete (safeConfig as any).sourceFileBase64;
    delete (safeConfig as any).diagrams;
  }

  let safeQuestions: Question[] | undefined = undefined;
  if (Array.isArray(questions)) {
    safeQuestions = questions.map((q) => {
      if (!q.diagram) return q;
      const diag = { ...q.diagram };
      if (diag.imageUrl && diag.imageUrl.startsWith('data:') && diag.imageUrl.length > 20000) {
        if (diag.fallbackImageUrl && !diag.fallbackImageUrl.startsWith('data:')) {
          diag.imageUrl = diag.fallbackImageUrl;
          diag.source = 'web_image';
        } else {
          delete diag.imageUrl;
          if (diag.source === 'ai_image') {
            diag.source = 'web_image';
          }
        }
      }
      return { ...q, diagram: diag };
    });
  }

  return { safeConfig, safeQuestions };
};

// Helper to get formatted IST date and time
export const getISTDateString = (d: Date = new Date()): string => {
  const istOffsetMs = 5.5 * 3600 * 1000;
  const istDate = new Date(d.getTime() + (d.getTimezoneOffset() * 60000) + istOffsetMs);
  const yyyy = istDate.getFullYear();
  const mm = String(istDate.getMonth() + 1).padStart(2, '0');
  const dd = String(istDate.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const getISTTimeString = (d: Date = new Date()): string => {
  const istOffsetMs = 5.5 * 3600 * 1000;
  const istDate = new Date(d.getTime() + (d.getTimezoneOffset() * 60000) + istOffsetMs);
  let hours = istDate.getHours();
  const minutes = String(istDate.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${ampm} IST`;
};

// ==========================================
// SCHOLAR USERNAMES & HANDLE MANAGEMENT
// ==========================================

export const sanitizeUsernameCandidate = (raw: string): string => {
  let cleaned = (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '');
  if (cleaned.length < 3) {
    cleaned = `scholar_${cleaned}`.replace(/^_+|_+$/g, '');
  }
  return cleaned.slice(0, 20);
};

export const checkUsernameAvailability = async (
  usernameCandidate: string,
  currentUid?: string
): Promise<{ available: boolean; error?: string; username: string }> => {
  const normalized = (usernameCandidate || '').trim().toLowerCase();

  if (!normalized) {
    return { available: false, error: 'Username cannot be blank.', username: normalized };
  }
  if (normalized.length < 3) {
    return { available: false, error: 'Username must be at least 3 characters.', username: normalized };
  }
  if (normalized.length > 25) {
    return { available: false, error: 'Username cannot exceed 25 characters.', username: normalized };
  }
  if (!/^[a-z0-9_]+$/.test(normalized)) {
    return { available: false, error: 'Only lowercase letters, numbers, and underscores are allowed.', username: normalized };
  }
  if (/^_+$/.test(normalized)) {
    return { available: false, error: 'Username must contain alphanumeric characters.', username: normalized };
  }

  try {
    const reservationRef = doc(db, 'usernames', normalized);
    const snap = await getDoc(reservationRef);
    if (snap.exists()) {
      const data = snap.data();
      if (currentUid && data.uid === currentUid) {
        return { available: true, username: normalized };
      }
      return { available: false, error: `@${normalized} is already taken by another scholar.`, username: normalized };
    }
    return { available: true, username: normalized };
  } catch (err: any) {
    console.warn('Username check error:', err);
    return { available: true, username: normalized };
  }
};

export const ensureUserUniqueUsername = async (
  uid: string,
  displayName?: string | null,
  email?: string | null
): Promise<string> => {
  try {
    const userRef = doc(db, 'users', uid);
    const userSnap = await fastGetDoc(userRef);
    if (userSnap.exists()) {
      const userData = userSnap.data();
      if (userData.username && typeof userData.username === 'string' && userData.username.trim().length >= 3) {
        const normalized = userData.username.toLowerCase().trim();
        const resRef = doc(db, 'usernames', normalized);
        const resSnap = await fastGetDoc(resRef);
        if (!resSnap.exists() || resSnap.data()?.uid !== uid) {
          await setDoc(resRef, { username: normalized, uid, createdAt: new Date().toISOString() }, { merge: true });
        }
        return userData.username;
      }
    }

    // Generate unique username candidates and verify in parallel
    const baseSource = (displayName || email?.split('@')[0] || 'scholar');
    const cleanBase = sanitizeUsernameCandidate(baseSource);

    const candidates = [
      cleanBase,
      `${cleanBase}_${Math.floor(10 + Math.random() * 90)}`,
      `${cleanBase}_${Math.floor(100 + Math.random() * 900)}`,
      `scholar_${Math.floor(1000 + Math.random() * 9000)}`
    ];

    const checks = await Promise.all(candidates.map((cand) => checkUsernameAvailability(cand, uid)));
    let finalUsername = checks.find((c) => c.available)?.username || '';

    if (!finalUsername) {
      finalUsername = `scholar_${Date.now().toString(36).slice(-5)}`;
    }

    const batch = writeBatch(db);
    const reservationRef = doc(db, 'usernames', finalUsername);
    batch.set(reservationRef, {
      username: finalUsername,
      uid,
      createdAt: new Date().toISOString()
    });
    batch.set(userRef, {
      username: finalUsername,
      usernameLower: finalUsername.toLowerCase(),
      updatedAt: new Date().toISOString()
    }, { merge: true });

    await batch.commit();
    return finalUsername;
  } catch (error) {
    console.error('Failed to ensure unique username:', error);
    return `scholar_${uid.slice(0, 6)}`;
  }
};

export const updateUserCustomUsername = async (
  user: UserProfile,
  newUsernameRaw: string
): Promise<{ success: boolean; username?: string; error?: string }> => {
  if (!user || !user.uid) {
    return { success: false, error: 'Authentication required to update username.' };
  }

  const check = await checkUsernameAvailability(newUsernameRaw, user.uid);
  if (!check.available) {
    return { success: false, error: check.error || 'Username is unavailable.' };
  }

  const normalizedNew = check.username;
  const oldUsername = user.username?.toLowerCase()?.trim();

  if (oldUsername === normalizedNew) {
    try {
      const batch = writeBatch(db);
      const newRef = doc(db, 'usernames', normalizedNew);
      batch.set(newRef, {
        username: normalizedNew,
        uid: user.uid,
        createdAt: new Date().toISOString()
      }, { merge: true });

      const userRef = doc(db, 'users', user.uid);
      batch.set(userRef, {
        username: normalizedNew,
        usernameLower: normalizedNew,
        hasCustomUsername: true,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      await batch.commit();
      return { success: true, username: normalizedNew };
    } catch (err: any) {
      console.error('Failed to confirm username:', err);
      return { success: false, error: err.message || 'Failed to save username to database.' };
    }
  }

  try {
    const batch = writeBatch(db);

    // Release old reservation if it existed
    if (oldUsername) {
      const oldRef = doc(db, 'usernames', oldUsername);
      batch.delete(oldRef);
    }

    // Set new reservation
    const newRef = doc(db, 'usernames', normalizedNew);
    batch.set(newRef, {
      username: normalizedNew,
      uid: user.uid,
      createdAt: new Date().toISOString()
    });

    // Update user profile
    const userRef = doc(db, 'users', user.uid);
    batch.set(userRef, {
      username: normalizedNew,
      usernameLower: normalizedNew,
      hasCustomUsername: true,
      updatedAt: new Date().toISOString()
    }, { merge: true });

    await batch.commit();
    return { success: true, username: normalizedNew };
  } catch (err: any) {
    console.error('Failed to update username:', err);
    return { success: false, error: err.message || 'Failed to save username to database.' };
  }
};

// Auth helper functions
export const signInWithGoogle = async (): Promise<UserProfile | null> => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    if (!user) return null;

    const additionalInfo = getAdditionalUserInfo(result);
    const isNewAuthUser = additionalInfo?.isNewUser === true;

    const todayDate = getISTDateString();
    const userRef = doc(db, 'users', user.uid);
    const existingDoc = await getDoc(userRef);
    const existingData = existingDoc.exists() ? existingDoc.data() : {};

    // Auto-ensure unique username for existing and new users
    let assignedUsername = existingData.username;
    if (!assignedUsername) {
      assignedUsername = await ensureUserUniqueUsername(user.uid, user.displayName, user.email);
    }

    // Existing account check: if user already has an account in Firestore (or confirmed a custom username)
    // do not prompt them to create a username again when signing in from another device.
    const hasExistingAccount =
      existingData.hasCustomUsername === true ||
      (existingDoc.exists() && Boolean(existingData.username) && (Boolean(existingData.createdAt) || !isNewAuthUser)) ||
      (!isNewAuthUser && existingDoc.exists() && (Boolean(existingData.createdAt) || Boolean(existingData.lastLoginAt)));

    const userProfile: UserProfile = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      username: assignedUsername || undefined,
      usernameLower: assignedUsername ? assignedUsername.toLowerCase() : undefined,
      hasCustomUsername: hasExistingAccount,
      photoURL: user.photoURL,
      createdAt: existingData.createdAt || new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
      quizzesCompleted: extractNumericStat(existingData.quizzesCompleted, 0),
      totalQuestionsAnswered: extractNumericStat(existingData.totalQuestionsAnswered, 0),
      totalScore: extractNumericStat(existingData.totalScore, 0),
      savedQuizzesCount: extractNumericStat(existingData.savedQuizzesCount, 0),
      currentStreak: extractNumericStat(existingData.currentStreak, 1),
      lastCheckInDate: existingData.lastCheckInDate || todayDate,
      attendanceDaysCount: extractNumericStat(existingData.attendanceDaysCount, 1),
    };

    await setDoc(userRef, {
      ...userProfile,
      updatedAt: new Date().toISOString()
    }, { merge: true });

    // Auto-record daily login attendance
    recordAttendance(userProfile, 'daily_login').catch(console.warn);

    return userProfile;
  } catch (error: any) {
    if (
      error?.code === 'auth/popup-closed-by-user' || 
      error?.code === 'auth/cancelled-popup-request' ||
      error?.message?.includes('popup-closed-by-user')
    ) {
      return null;
    }
    if (error?.code === 'auth/popup-blocked') {
      throw new Error('Sign-in popup was blocked by your browser. Please allow popups or open the app in a new tab.');
    }
    console.error('Google Sign-in Error:', error);
    throw error;
  }
};

export const signOutUser = async (): Promise<void> => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error('Sign-out Error:', error);
    throw error;
  }
};

export const listenToAuthChanges = (callback: (user: UserProfile | null) => void): Unsubscribe => {
  let unsubUser: Unsubscribe | null = null;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  const clearFallbackTimer = () => {
    if (fallbackTimer !== null) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
  };

  const buildProfileFromSnapshot = (user: User, data: Record<string, any>): UserProfile => ({
    uid: user.uid,
    email: user.email,
    displayName: data.displayName || user.displayName,
    username: data.username || undefined,
    usernameLower: data.usernameLower || (data.username ? data.username.toLowerCase() : undefined),
    hasCustomUsername: Boolean(data.hasCustomUsername || (data.username && data.createdAt)),
    photoURL: data.photoURL || user.photoURL,
    createdAt: data.createdAt,
    lastLoginAt: data.lastLoginAt,
    quizzesCompleted: extractNumericStat(data.quizzesCompleted, 0),
    totalQuestionsAnswered: extractNumericStat(data.totalQuestionsAnswered, 0),
    totalScore: extractNumericStat(data.totalScore, 0),
    savedQuizzesCount: extractNumericStat(data.savedQuizzesCount, 0),
    currentStreak: extractNumericStat(data.currentStreak, 1),
    lastCheckInDate: data.lastCheckInDate,
    attendanceDaysCount: extractNumericStat(data.attendanceDaysCount, 1),
    isBanned: data.isBanned || false,
    banReason: data.banReason || '',
  });

  const unsubAuth = onAuthStateChanged(auth, (user: User | null) => {
    clearFallbackTimer();
    if (unsubUser) {
      unsubUser();
      unsubUser = null;
    }

    if (user) {
      const userRef = doc(db, 'users', user.uid);
      let resolvedOnce = false;

      // Immediately hydrate from local cache or auth token fallback if network is slow/offline
      getDocFromCache(userRef)
        .then((cachedDoc) => {
          if (!resolvedOnce && cachedDoc.exists()) {
            resolvedOnce = true;
            clearFallbackTimer();
            callback(buildProfileFromSnapshot(user, cachedDoc.data()));
          }
        })
        .catch(() => {});

      fallbackTimer = setTimeout(() => {
        if (!resolvedOnce) {
          resolvedOnce = true;
          callback({
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL,
          });
        }
      }, 1500);

      // Real-time listener for user profile document
      unsubUser = onSnapshot(userRef, (userDoc) => {
        clearFallbackTimer();
        resolvedOnce = true;
        const todayStr = getISTDateString();
        if (userDoc.exists()) {
          const data = userDoc.data();

          // Auto-assign unique username for existing users if missing
          if (!data.username) {
            ensureUserUniqueUsername(user.uid, data.displayName || user.displayName, user.email).catch(console.warn);
          }

          const profile = buildProfileFromSnapshot(user, data);

          // Automatically record daily login attendance if not yet checked in today
          if (data.lastCheckInDate !== todayStr) {
            recordAttendance(profile, 'daily_login').catch(console.warn);
          }

          callback(profile);
        } else {
          const newProfile: UserProfile = {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL,
            currentStreak: 1,
            lastCheckInDate: todayStr,
            attendanceDaysCount: 1,
            createdAt: new Date().toISOString(),
            lastLoginAt: new Date().toISOString()
          };
          ensureUserUniqueUsername(user.uid, user.displayName, user.email).catch(console.warn);
          recordAttendance(newProfile, 'daily_login').catch(console.warn);
          callback(newProfile);
        }
      }, (error) => {
        clearFallbackTimer();
        resolvedOnce = true;
        console.warn('Auth snapshot error:', error);
        callback({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL
        });
      });
    } else {
      callback(null);
    }
  });

  return () => {
    clearFallbackTimer();
    unsubAuth();
    if (unsubUser) {
      unsubUser();
      unsubUser = null;
    }
  };
};

// ==========================================
// ATTENDANCE & STREAK SYSTEM (Real-Time)
// ==========================================

export const recordAttendance = async (
  user: UserProfile,
  activityType: 'manual_checkin' | 'quiz_completion' | 'daily_login' | 'chat_interaction',
  extra?: { subject?: string; score?: number }
): Promise<AttendanceRecord> => {
  try {
    const todayStr = getISTDateString();
    const timeStr = getISTTimeString();
    const attendanceDocId = `${user.uid}_${todayStr}`;
    const attendanceRef = doc(db, 'attendance', attendanceDocId);

    // Fetch latest user document from DB to guarantee accurate streak calculation and prevent race conditions
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef).catch(() => null);
    const dbUserData = userSnap?.exists() ? userSnap.data() : null;
    const lastDateStr = dbUserData?.lastCheckInDate || user.lastCheckInDate;
    const currentStoredStreak = extractNumericStat(dbUserData?.currentStreak, user.currentStreak || 0);

    // Calculate streak using UTC day differences on IST date strings to avoid timezone drift
    let newStreak = Math.max(1, currentStoredStreak);
    let isNewDay = true;

    if (lastDateStr) {
      if (lastDateStr === todayStr) {
        // Already checked in today, keep same streak
        isNewDay = false;
        newStreak = Math.max(1, currentStoredStreak);
      } else {
        const [y1, m1, d1] = lastDateStr.split('-').map(Number);
        const [y2, m2, d2] = todayStr.split('-').map(Number);
        const t1 = Date.UTC(y1, m1 - 1, d1);
        const t2 = Date.UTC(y2, m2 - 1, d2);
        const diffDays = Math.round((t2 - t1) / (1000 * 3600 * 24));
        
        if (diffDays === 1) {
          // Consecutive day: Increment streak
          newStreak = currentStoredStreak + 1;
        } else if (diffDays > 1) {
          // Streak broken: Reset to 1
          newStreak = 1;
        } else {
          // Same day or clock skew
          isNewDay = false;
          newStreak = Math.max(1, currentStoredStreak);
        }
      }
    } else {
      newStreak = 1;
    }

    const record: AttendanceRecord = {
      id: attendanceDocId,
      userId: user.uid,
      displayName: user.displayName || 'NCERT Scholar',
      email: user.email || undefined,
      photoURL: user.photoURL || undefined,
      date: todayStr,
      timestamp: Date.now(),
      timeStr,
      activityType,
      currentStreak: newStreak,
      subjectAttempted: extra?.subject || undefined,
      scoreGained: extra?.score !== undefined ? extra.score : undefined
    };

    const sanitizedRecord = sanitizeForFirestore(record);

    // Save attendance record
    await setDoc(attendanceRef, sanitizedRecord, { merge: true });

    // Update user profile streak & stats
    await setDoc(userRef, sanitizeForFirestore({
      currentStreak: newStreak,
      lastCheckInDate: todayStr,
      attendanceDaysCount: isNewDay ? increment(1) : (user.attendanceDaysCount || 1),
      lastActive: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }), { merge: true });

    return record;
  } catch (error) {
    console.error('Failed to record attendance:', error);
    throw error;
  }
};

/**
 * Real-time subscription to global attendance log (for admin & live attendance feed)
 */
export const subscribeToAttendance = (
  callback: (records: AttendanceRecord[]) => void,
  dateFilter?: string
): Unsubscribe => {
  try {
    const attendanceCol = collection(db, 'attendance');
    const q = query(attendanceCol, limit(1000));

    return onSnapshot(q, (snapshot) => {
      let records: AttendanceRecord[] = [];
      snapshot.forEach(docSnap => {
        const data = docSnap.data() as AttendanceRecord;
        records.push({
          ...data,
          id: docSnap.id
        });
      });
      // Sort newest first
      records.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

      if (dateFilter && dateFilter.trim() !== '') {
        const targetDate = dateFilter.trim();
        records = records.filter(r => r.date === targetDate);
      }

      callback(records);
    }, (error) => {
      console.warn('Attendance onSnapshot error:', error);
      callback([]);
    });
  } catch (error) {
    console.error('Error setting up attendance subscription:', error);
    callback([]);
    return () => {};
  }
};

/**
 * Direct fetch for all attendance records (for admin dashboard initial hydration)
 */
export const fetchAllAttendanceForAdmin = async (dateFilter?: string): Promise<AttendanceRecord[]> => {
  try {
    const attendanceCol = collection(db, 'attendance');
    const q = query(attendanceCol, limit(400));
    const snapshot = await fastGetDocs(q, 'admin_attendance');
    let records: AttendanceRecord[] = [];
    snapshot.forEach(docSnap => {
      const data = docSnap.data() as AttendanceRecord;
      records.push({
        ...data,
        id: docSnap.id
      });
    });
    records.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    if (dateFilter && dateFilter.trim() !== '') {
      records = records.filter(r => r.date === dateFilter.trim());
    }
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance');
    return [];
  }
};

/**
 * Fetch personal attendance history for a single user (indexed where query instead of full collection scan)
 */
export const fetchUserAttendance = async (userId: string): Promise<AttendanceRecord[]> => {
  try {
    const attendanceCol = collection(db, 'attendance');
    const q = query(attendanceCol, where('userId', '==', userId), limit(60));
    const snapshot = await fastGetDocs(q, `user_att_${userId}`);
    const records: AttendanceRecord[] = [];
    snapshot.forEach(docSnap => {
      const data = docSnap.data() as AttendanceRecord;
      records.push({
        ...data,
        id: docSnap.id
      });
    });
    records.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `attendance/${userId}`);
    return [];
  }
};

// ==========================================
// QUIZ HISTORY (Real-Time Synchronized)
// ==========================================

export const saveQuizResultToCloud = async (
  userId: string, 
  result: QuizResultRecord,
  userProfile?: UserProfile | null
): Promise<void> => {
  try {
    const timestamp = result.timestamp || Date.now();
    const timeIST = result.timeIST || getISTTimeString();
    const date = result.date || getISTDateString();
    const userName = userProfile?.displayName || result.userName || (userId.startsWith('guest_') ? 'Guest Scholar' : 'Scholar');
    const userEmail = userProfile?.email || null;
    const userPhoto = userProfile?.photoURL || null;

    const { safeConfig, safeQuestions } = stripHeavyImagesForFirestore(result.config, result.questions);

    const rawResultData = {
      ...result,
      config: safeConfig || result.config,
      questions: safeQuestions || result.questions,
      userId,
      timestamp,
      timeIST,
      date,
      userName,
      userDisplayName: userName,
      userEmail,
      userPhoto,
      subject: result.subject || result.config?.subject || 'Assessment',
      class: result.class || result.config?.class || 'NCERT',
      topics: result.topics || result.config?.topics || [],
      strength: result.strength || result.config?.strength || 'Medium',
      score: result.score,
      total: result.total,
      percentage: Math.round((result.score / Math.max(1, result.total)) * 100)
    };

    const fullResultData = sanitizeForFirestore(rawResultData);

    // 1. Save in user's subcollection if authenticated
    if (userId && !userId.startsWith('guest_')) {
      try {
        const historyRef = doc(db, 'users', userId, 'quizHistory', result.id);
        await setDoc(historyRef, fullResultData, { merge: true });
      } catch (subErr) {
        console.warn('Subcollection write notice:', subErr);
      }
    }

    // 2. Mirror into top-level quizAssessments collection for fast direct query in Admin Panel
    try {
      const docKey = `${userId}_${result.id}`;
      const topLevelRef = doc(db, 'quizAssessments', docKey);
      await setDoc(topLevelRef, fullResultData, { merge: true });

      // Also mirror with result.id as document key to guarantee collectionGroup fallback match
      if (result.id && result.id !== docKey) {
        await setDoc(doc(db, 'quizAssessments', result.id), fullResultData, { merge: true }).catch(() => {});
      }
    } catch (mirrorErr) {
      console.warn('Mirror quizAssessments write notice:', mirrorErr);
    }

    // 3. Also update aggregated user stats in users/{userId} if authenticated
    if (userId && !userId.startsWith('guest_')) {
      try {
        const userRef = doc(db, 'users', userId);
        const userSnap = await getDoc(userRef).catch(() => null);
        let currScore = 0;
        let currQuizzes = 0;
        let currQuestions = 0;
        let hasCorruptField = false;

        if (userSnap && userSnap.exists()) {
          const uData = userSnap.data();
          if (
            (uData.totalScore && typeof uData.totalScore === 'object' && !isFirestoreFieldValue(uData.totalScore)) ||
            (uData.quizzesCompleted && typeof uData.quizzesCompleted === 'object' && !isFirestoreFieldValue(uData.quizzesCompleted)) ||
            (uData.totalQuestionsAnswered && typeof uData.totalQuestionsAnswered === 'object' && !isFirestoreFieldValue(uData.totalQuestionsAnswered))
          ) {
            hasCorruptField = true;
            currScore = extractNumericStat(uData.totalScore, 0);
            currQuizzes = extractNumericStat(uData.quizzesCompleted, 0);
            currQuestions = extractNumericStat(uData.totalQuestionsAnswered, 0);
          }
        }

        if (hasCorruptField) {
          // Heal the document by overwriting corrupted map with clean numeric sums
          await setDoc(userRef, {
            lastQuizAt: new Date().toISOString(),
            quizzesCompleted: currQuizzes + 1,
            totalQuestionsAnswered: currQuestions + result.total,
            totalScore: currScore + result.score,
            lastActive: new Date().toISOString()
          }, { merge: true });
        } else {
          await setDoc(userRef, {
            lastQuizAt: new Date().toISOString(),
            quizzesCompleted: increment(1),
            totalQuestionsAnswered: increment(result.total),
            totalScore: increment(result.score),
            lastActive: new Date().toISOString()
          }, { merge: true });
        }
      } catch (statErr) {
        console.warn('User stat increment notice:', statErr);
      }
    }

    // 4. Automatically record attendance for completing a quiz (for logged in scholars)
    if (userId && !userId.startsWith('guest_')) {
      const profileToRecord: UserProfile = userProfile || {
        uid: userId,
        displayName: userName,
        email: userEmail || undefined,
        photoURL: userPhoto || undefined
      };
      recordAttendance(profileToRecord, 'quiz_completion', {
        subject: `${result.config?.class || 'NCERT'} ${result.config?.subject || 'Assessment'}`,
        score: result.score
      }).catch(console.warn);
    }
  } catch (error) {
    console.error('Failed to save quiz result to Firestore:', error);
  }
};

export const fetchUserQuizHistory = async (userId: string): Promise<QuizResultRecord[]> => {
  try {
    const historyCol = collection(db, 'users', userId, 'quizHistory');
    const snapshot = await fastGetDocs(query(historyCol, limit(50)), `hist_${userId}`);
    
    const list: QuizResultRecord[] = [];
    snapshot.forEach(docSnap => {
      list.push(docSnap.data() as QuizResultRecord);
    });
    const sorted = list.sort((a, b) => {
      const tA = a.timestamp || (a.date ? new Date(a.date).getTime() : 0);
      const tB = b.timestamp || (b.date ? new Date(b.date).getTime() : 0);
      return tB - tA;
    });
    writeLocalCache(`uquiz_swr_hist_${userId}`, sorted);
    return sorted;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${userId}/quizHistory`);
    return getCachedUserHistory(userId);
  }
};

/**
 * Real-time subscription to user's quiz history
 */
export const subscribeToUserQuizHistory = (
  userId: string,
  callback: (history: QuizResultRecord[]) => void
): Unsubscribe => {
  try {
    const cached = getCachedUserHistory(userId);
    if (cached.length > 0) {
      callback(cached);
    }
    const historyCol = collection(db, 'users', userId, 'quizHistory');
    return onSnapshot(query(historyCol, limit(50)), (snapshot) => {
      const list: QuizResultRecord[] = [];
      snapshot.forEach(docSnap => {
        list.push(docSnap.data() as QuizResultRecord);
      });
      list.sort((a, b) => {
        const tA = a.timestamp || (a.date ? new Date(a.date).getTime() : 0);
        const tB = b.timestamp || (b.date ? new Date(b.date).getTime() : 0);
        return tB - tA;
      });
      writeLocalCache(`uquiz_swr_hist_${userId}`, list);
      callback(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${userId}/quizHistory`);
      fetchUserQuizHistory(userId).then(callback).catch(() => callback(cached));
    });
  } catch (error) {
    console.error('Failed to subscribe to quiz history:', error);
    fetchUserQuizHistory(userId).then(callback).catch(() => callback([]));
    return () => {};
  }
};

export const deleteUserQuizResult = async (userId: string, resultId: string): Promise<void> => {
  try {
    const docRef = doc(db, 'users', userId, 'quizHistory', resultId);
    const snap = await getDoc(docRef);
    const oldData = snap.exists() ? (snap.data() as QuizResultRecord) : null;
    await deleteDoc(docRef);

    if (oldData) {
      const userRef = doc(db, 'users', userId);
      await setDoc(userRef, {
        quizzesCompleted: increment(-1),
        totalQuestionsAnswered: increment(-oldData.total),
        totalScore: increment(-oldData.score),
        updatedAt: new Date().toISOString()
      }, { merge: true });
    }
  } catch (error) {
    console.error('Failed to delete quiz result:', error);
  }
};

/**
 * Admin: Delete any user's specific quiz result and recalculate aggregate metrics
 */
export const adminDeleteUserQuizResult = async (userId: string, resultId: string): Promise<void> => {
  return deleteUserQuizResult(userId, resultId);
};

/**
 * Admin: Modify score and details of any quiz result
 */
export const adminUpdateUserQuizResult = async (
  userId: string,
  resultId: string,
  updatedFields: Partial<QuizResultRecord>
): Promise<void> => {
  try {
    const docRef = doc(db, 'users', userId, 'quizHistory', resultId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) throw new Error('Result record not found');
    const oldData = snap.data() as QuizResultRecord;

    await setDoc(docRef, updatedFields, { merge: true });

    // If score or total questions changed, update aggregate user score
    if (updatedFields.score !== undefined || updatedFields.total !== undefined) {
      const scoreDiff = (updatedFields.score !== undefined ? updatedFields.score : oldData.score) - oldData.score;
      const totalDiff = (updatedFields.total !== undefined ? updatedFields.total : oldData.total) - oldData.total;
      
      const userRef = doc(db, 'users', userId);
      await setDoc(userRef, {
        totalScore: increment(scoreDiff),
        totalQuestionsAnswered: increment(totalDiff),
        updatedAt: new Date().toISOString()
      }, { merge: true });
    }
  } catch (error) {
    console.error('Admin update quiz result error:', error);
    throw error;
  }
};

/**
 * Admin: Delete all quiz history records for a user
 */
export const adminDeleteAllUserQuizHistory = async (userId: string): Promise<void> => {
  try {
    const historyCol = collection(db, 'users', userId, 'quizHistory');
    const snapshot = await getDocs(historyCol);
    const deletePromises = snapshot.docs.map(d => deleteDoc(d.ref));
    await Promise.all(deletePromises);

    const userRef = doc(db, 'users', userId);
    await setDoc(userRef, {
      quizzesCompleted: 0,
      totalQuestionsAnswered: 0,
      totalScore: 0,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    console.error('Admin delete all quiz history error:', error);
    throw error;
  }
};

/**
 * Admin: Update user profile stats (score, streak, quizzes, attendance, display name)
 */
export const adminUpdateUserProfile = async (
  userId: string,
  updatedData: Partial<UserProfile>
): Promise<void> => {
  try {
    const userRef = doc(db, 'users', userId);
    await setDoc(userRef, {
      ...updatedData,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    console.error('Admin update user profile error:', error);
    throw error;
  }
};


// ==========================================
// CLOUD QUIZ STORAGE VAULT (Limit: 50 Quizzes)
// ==========================================

export const fetchUserSavedQuizzes = async (userId: string): Promise<SavedQuizRecord[]> => {
  try {
    const savedCol = collection(db, 'users', userId, 'savedQuizzes');
    const q = query(savedCol, orderBy('timestamp', 'desc'), limit(20));
    const snapshot = await fastGetDocs(q, `saved_${userId}`);
    
    const list: SavedQuizRecord[] = [];
    snapshot.forEach(docSnap => {
      list.push(docSnap.data() as SavedQuizRecord);
    });
    writeLocalCache(`uquiz_swr_saved_${userId}`, list);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${userId}/savedQuizzes`);
    return getCachedSavedQuizzes(userId);
  }
};

/**
 * Real-time subscription to saved quizzes in cloud vault
 */
export const subscribeToUserSavedQuizzes = (
  userId: string,
  callback: (quizzes: SavedQuizRecord[]) => void
): Unsubscribe => {
  try {
    const cached = getCachedSavedQuizzes(userId);
    if (cached.length > 0) {
      callback(cached);
    }
    const savedCol = collection(db, 'users', userId, 'savedQuizzes');
    const q = query(savedCol, orderBy('timestamp', 'desc'), limit(20));
    return onSnapshot(q, (snapshot) => {
      const list: SavedQuizRecord[] = [];
      snapshot.forEach(docSnap => {
        list.push(docSnap.data() as SavedQuizRecord);
      });
      writeLocalCache(`uquiz_swr_saved_${userId}`, list);
      callback(list);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${userId}/savedQuizzes`);
      fetchUserSavedQuizzes(userId).then(callback).catch(() => callback(cached));
    });
  } catch (error) {
    console.error('Failed to subscribe to saved quizzes:', error);
    callback([]);
    return () => {};
  }
};

export const saveQuizToCloudBank = async (
  userId: string,
  title: string,
  config: QuizConfig,
  questions: Question[],
  description?: string,
  isPreSaved: boolean = false
): Promise<SavedQuizRecord> => {
  try {
    const existing = await fetchUserSavedQuizzes(userId);
    if (existing.length >= MAX_CLOUD_QUIZZES_LIMIT) {
      throw new Error(`Cloud Storage Quota Reached: You have reached the maximum limit of ${MAX_CLOUD_QUIZZES_LIMIT} saved quizzes. Please delete some quizzes to free up slots.`);
    }

    const { safeConfig, safeQuestions } = stripHeavyImagesForFirestore(config, questions);
    const quizId = 'saved_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
    const newRecord: SavedQuizRecord = {
      id: quizId,
      userId,
      title: title.trim() || `${config.class} ${config.subject} Assessment`,
      description: description?.trim() || `${config.topics.slice(0, 3).join(', ')} (${questions.length} Qs, ${config.strength})`,
      createdAt: new Date().toISOString(),
      timestamp: Date.now(),
      config: safeConfig || config,
      questions: safeQuestions || questions,
      isPreSaved
    };

    const docRef = doc(db, 'users', userId, 'savedQuizzes', quizId);
    await setDoc(docRef, sanitizeForFirestore(newRecord));
    writeLocalCache(`uquiz_swr_saved_${userId}`, [newRecord, ...existing]);

    const userRef = doc(db, 'users', userId);
    await setDoc(userRef, {
      savedQuizzesCount: existing.length + 1,
      updatedAt: new Date().toISOString()
    }, { merge: true });

    return newRecord;
  } catch (error) {
    console.error('Save to Cloud Bank Error:', error);
    throw error;
  }
};

export const deleteSavedQuiz = async (userId: string, quizId: string): Promise<void> => {
  try {
    const docRef = doc(db, 'users', userId, 'savedQuizzes', quizId);
    await deleteDoc(docRef);

    const userRef = doc(db, 'users', userId);
    await setDoc(userRef, {
      savedQuizzesCount: increment(-1),
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    console.error('Failed to delete saved quiz:', error);
    throw error;
  }
};

export const deleteAllSavedQuizzes = async (userId: string): Promise<void> => {
  try {
    const savedCol = collection(db, 'users', userId, 'savedQuizzes');
    const snapshot = await getDocs(savedCol);
    const deletePromises = snapshot.docs.map(d => deleteDoc(d.ref));
    await Promise.all(deletePromises);

    const userRef = doc(db, 'users', userId);
    await setDoc(userRef, {
      savedQuizzesCount: 0,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    console.error('Failed to delete all saved quizzes:', error);
    throw error;
  }
};

// ==========================================
// SHARED QUIZZES (Public Challenges)
// ==========================================

/**
 * Computes a stable deterministic ID for a quiz based on its academic content.
 * This guarantees the exact same share link is generated every time for the same quiz.
 */
export const computeDeterministicQuizId = (config: QuizConfig, questions: Question[]): string => {
  const questionFingerprints = (questions || [])
    .slice(0, 20)
    .map(q => (q.question || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 30))
    .join('');

  const classFingerprint = (config.class || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const subjectFingerprint = (config.subject || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const countFingerprint = String(questions?.length || 0);

  const rawSeed = `${classFingerprint}_${subjectFingerprint}_${countFingerprint}_${questionFingerprints}`;

  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < rawSeed.length; i++) {
    const ch = rawSeed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  const hash36 = (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).toLowerCase();
  return `q_${hash36}`;
};

export const publishSharedQuiz = async (
  config: QuizConfig,
  questions: Question[],
  user?: UserProfile | null
): Promise<string> => {
  try {
    const quizId = computeDeterministicQuizId(config, questions);
    const quizRef = doc(db, 'sharedQuizzes', quizId);

    // If already published, always re-use the exact same link and record
    const existingSnap = await getDoc(quizRef);
    if (existingSnap.exists()) {
      return quizId;
    }

    const topicsStr = config.topics && config.topics.length > 0 ? config.topics.slice(0, 2).join(', ') : config.subject;
    const title = `${config.class} ${config.subject}: ${topicsStr} (${questions.length} Qs)`;
    const { safeConfig, safeQuestions } = stripHeavyImagesForFirestore(config, questions);

    const sharedData: SharedQuiz = {
      id: quizId,
      creatorId: user?.uid || 'guest',
      creatorName: user?.displayName || 'NCERT Scholar',
      creatorPhoto: user?.photoURL || '',
      title,
      createdAt: new Date().toISOString(),
      timestamp: Date.now(),
      config: safeConfig || config,
      questions: safeQuestions || questions,
      playsCount: 0
    };

    await setDoc(quizRef, sanitizeForFirestore(sharedData));
    return quizId;
  } catch (error) {
    console.error('Failed to publish shared quiz:', error);
    throw error;
  }
};

export const fetchSharedQuiz = async (quizId: string): Promise<SharedQuiz | null> => {
  try {
    const quizRef = doc(db, 'sharedQuizzes', quizId);
    const snapshot = await fastGetDoc(quizRef);
    if (!snapshot.exists()) return null;
    return snapshot.data() as SharedQuiz;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `sharedQuizzes/${quizId}`);
    return null;
  }
};

export const incrementQuizPlays = async (quizId: string): Promise<void> => {
  try {
    const quizRef = doc(db, 'sharedQuizzes', quizId);
    await updateDoc(quizRef, {
      playsCount: increment(1)
    });
  } catch (e) {
    // silent fail
  }
};

// ==========================================
// ADMIN REAL-TIME DYNAMIC AUTHENTICATION & QUERIES
// ==========================================

export const verifyAdminPassword = async (password: string): Promise<boolean> => {
  if (!password || typeof password !== 'string') return false;
  const cleanInput = password.trim().replace(/[:\s-]/g, '').toLowerCase();
  if (!cleanInput) return false;

  try {
    const response = await fetch('/api/admin/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password: cleanInput }),
    });

    if (response.ok) {
      const data = await response.json();
      return !!data.success;
    }
  } catch (e) {
    console.warn('Backend admin verify unreachable, performing client-side IST validation:', e);
  }

  const now = Date.now();
  for (const offset of [-60000, 0, 60000]) {
    const istMs = (now + offset) + (5.5 * 3600 * 1000);
    const istDate = new Date(istMs);

    const hours24 = istDate.getUTCHours();
    const hours12 = hours24 % 12 || 12;
    const mins = istDate.getUTCMinutes();

    const mm = String(mins).padStart(2, '0');
    const hh24 = String(hours24).padStart(2, '0');
    const hh12 = String(hours12).padStart(2, '0');

    const candidates = [
      `${hh24}${mm}`,
      `${hours24}${mm}`,
      `${hh12}${mm}`,
      `${hours12}${mm}`,
    ];

    if (candidates.includes(cleanInput)) {
      return true;
    }
  }

  return false;
};

/**
 * Helper to normalize and sanitize a UserProfile document from Firestore,
 * ensuring numeric fields are ALWAYS pure numbers and repairing corrupted records.
 */
export const normalizeUserProfileFromDoc = (docSnap: any): UserProfile => {
  const data = typeof docSnap.data === 'function' ? docSnap.data() : docSnap;
  const uid = docSnap.id || data.uid || '';

  const quizzesCompleted = extractNumericStat(data.quizzesCompleted ?? data.quizCount ?? data.quizzes, 0);
  const totalScore = extractNumericStat(data.totalScore ?? data.score ?? data.points, 0);
  const totalQuestionsAnswered = extractNumericStat(data.totalQuestionsAnswered ?? data.totalQuestions ?? (quizzesCompleted > 0 ? quizzesCompleted * 5 : 0), 0);
  const savedQuizzesCount = extractNumericStat(data.savedQuizzesCount, 0);
  const currentStreak = extractNumericStat(data.currentStreak, 1);
  const attendanceDaysCount = extractNumericStat(data.attendanceDaysCount, 0);

  // Background heal if corrupted object was found in the raw document
  if (
    (data.totalScore && typeof data.totalScore === 'object' && !isFirestoreFieldValue(data.totalScore)) ||
    (data.quizzesCompleted && typeof data.quizzesCompleted === 'object' && !isFirestoreFieldValue(data.quizzesCompleted)) ||
    (data.totalQuestionsAnswered && typeof data.totalQuestionsAnswered === 'object' && !isFirestoreFieldValue(data.totalQuestionsAnswered))
  ) {
    if (docSnap.ref) {
      setDoc(docSnap.ref, {
        totalScore,
        quizzesCompleted,
        totalQuestionsAnswered,
        currentStreak,
        attendanceDaysCount
      }, { merge: true }).catch(() => {});
    }
  }

  return {
    uid,
    email: data.email || null,
    displayName: data.displayName || 'Scholar',
    photoURL: data.photoURL || null,
    createdAt: data.createdAt || data.lastLoginAt || new Date().toISOString(),
    lastLoginAt: data.lastLoginAt || data.updatedAt,
    updatedAt: data.updatedAt,
    quizzesCompleted,
    totalQuestionsAnswered,
    totalScore,
    savedQuizzesCount,
    currentStreak,
    lastCheckInDate: data.lastCheckInDate,
    attendanceDaysCount
  };
};

/**
 * Real-time subscription to all users for Admin
 */
export const subscribeToAllUsersForAdmin = (
  callback: (users: UserProfile[]) => void
): Unsubscribe => {
  try {
    const usersCol = collection(db, 'users');
    return onSnapshot(usersCol, (snapshot) => {
      const users: UserProfile[] = [];
      snapshot.forEach(docSnap => {
        users.push(normalizeUserProfileFromDoc(docSnap));
      });
      callback(users);
    }, (error) => {
      console.warn('Admin users snapshot error:', error);
      callback([]);
    });
  } catch (error) {
    console.error('Error subscribing to admin users:', error);
    callback([]);
    return () => {};
  }
};

export const fetchAllUsersForAdmin = async (): Promise<UserProfile[]> => {
  try {
    const usersCol = collection(db, 'users');
    const snapshot = await fastGetDocs(query(usersCol, limit(300)), 'admin_users');
    const users: UserProfile[] = [];
    snapshot.forEach(docSnap => {
      users.push(normalizeUserProfileFromDoc(docSnap));
    });
    return users;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
    return [];
  }
};

export const fetchUserHistoryForAdmin = async (userId: string): Promise<QuizResultRecord[]> => {
  return fetchUserQuizHistory(userId);
};

export const fetchUserSavedQuizzesForAdmin = async (userId: string): Promise<SavedQuizRecord[]> => {
  return fetchUserSavedQuizzes(userId);
};

/**
 * Real-time subscription to all assessments across all scholars (for Admin panel)
 */
export const subscribeToAllQuizzesForAdmin = (
  callback: (quizzes: AdminUserQuizEntry[]) => void
): Unsubscribe => {
  try {
    // Listen to top-level quizAssessments mirror collection
    const assessmentsCol = collection(db, 'quizAssessments');
    const q = query(assessmentsCol, limit(500));

    return onSnapshot(q, (snapshot) => {
      const records: AdminUserQuizEntry[] = [];
      snapshot.forEach(docSnap => {
        const data = docSnap.data() as QuizResultRecord;
        const parentUserId = (data as any).userId || docSnap.id.split('_')[0] || 'anonymous';
        records.push({
          ...data,
          id: data.id || docSnap.id,
          userId: parentUserId,
          subject: data.subject || data.config?.subject || 'Assessment',
          class: data.class || data.config?.class || 'NCERT',
          topics: data.topics || data.config?.topics || [],
          strength: data.strength || data.config?.strength || 'Medium',
          userDisplayName: (data as any).userDisplayName || (data as any).userName || undefined,
          userEmail: (data as any).userEmail || undefined,
          userPhoto: (data as any).userPhoto || undefined,
          date: data.date || getISTDateString(),
          timeIST: data.timeIST || (data.timestamp ? getISTTimeString(new Date(data.timestamp)) : '')
        });
      });

      records.sort((a, b) => {
        const tA = a.timestamp || (a.date ? new Date(a.date).getTime() : 0);
        const tB = b.timestamp || (b.date ? new Date(b.date).getTime() : 0);
        return tB - tA;
      });

      callback(records);

      if (records.length === 0) {
        fetchAllQuizzesAcrossUsersForAdmin().then(res => {
          if (res && res.length > 0) callback(res);
        }).catch(console.warn);
      }
    }, (error) => {
      console.warn('subscribeToAllQuizzesForAdmin notice:', error);
      fetchAllQuizzesAcrossUsersForAdmin().then(callback).catch(() => callback([]));
    });
  } catch (err) {
    console.warn('subscribeToAllQuizzesForAdmin setup error:', err);
    fetchAllQuizzesAcrossUsersForAdmin().then(callback).catch(() => callback([]));
    return () => {};
  }
};

/**
 * Fetch all quizzes/assessments completed by all scholars (Multi-tiered resilient fetcher with auto-mirroring)
 */
export const fetchAllQuizzesAcrossUsersForAdmin = async (): Promise<AdminUserQuizEntry[]> => {
  const resultMap = new Map<string, AdminUserQuizEntry>();

  // 1 & 2 Parallel Tiers: Top-level quizAssessments + CollectionGroup quizHistory
  const [tier1Result, tier2Result] = await Promise.allSettled([
    fastGetDocs(query(collection(db, 'quizAssessments'), limit(500)), 'admin_assessments'),
    fastGetDocs(query(collectionGroup(db, 'quizHistory'), limit(500)), 'admin_cg_history'),
  ]);

  if (tier1Result.status === 'fulfilled') {
    tier1Result.value.forEach(docSnap => {
      const data = docSnap.data() as QuizResultRecord;
      const parentUserId = (data as any).userId || docSnap.id.split('_')[0] || 'anonymous';
      const key = `${parentUserId}_${data.id || docSnap.id}`;
      resultMap.set(key, {
        ...data,
        id: data.id || docSnap.id,
        userId: parentUserId,
        subject: data.subject || data.config?.subject || 'Assessment',
        class: data.class || data.config?.class || 'NCERT',
        topics: data.topics || data.config?.topics || [],
        strength: data.strength || data.config?.strength || 'Medium',
        userDisplayName: (data as any).userDisplayName || (data as any).userName || undefined,
        userEmail: (data as any).userEmail || undefined,
        userPhoto: (data as any).userPhoto || undefined,
        date: data.date || getISTDateString(),
        timeIST: data.timeIST || (data.timestamp ? getISTTimeString(new Date(data.timestamp)) : '')
      });
    });
  }

  if (tier2Result.status === 'fulfilled') {
    tier2Result.value.forEach(docSnap => {
      const data = docSnap.data() as QuizResultRecord;
      const parentUserId = docSnap.ref.parent.parent?.id || (data as any).userId || 'anonymous';
      const key = `${parentUserId}_${data.id || docSnap.id}`;
      if (!resultMap.has(key)) {
        const entry: AdminUserQuizEntry = {
          ...data,
          id: data.id || docSnap.id,
          userId: parentUserId,
          subject: data.subject || data.config?.subject || 'Assessment',
          class: data.class || data.config?.class || 'NCERT',
          topics: data.topics || data.config?.topics || [],
          strength: data.strength || data.config?.strength || 'Medium',
          userDisplayName: (data as any).userDisplayName || (data as any).userName || undefined,
          userEmail: (data as any).userEmail || undefined,
          userPhoto: (data as any).userPhoto || undefined,
          date: data.date || getISTDateString(),
          timeIST: data.timeIST || (data.timestamp ? getISTTimeString(new Date(data.timestamp)) : '')
        };
        resultMap.set(key, entry);
        setDoc(doc(db, 'quizAssessments', key), sanitizeForFirestore(entry), { merge: true }).catch(() => {});
      }
    });
  }

  // 3. Third Tier ONLY if fast indexed tiers returned empty (avoids N+1 reads on populated DB)
  if (resultMap.size === 0) {
    try {
      const usersCol = collection(db, 'users');
      const usersSnap = await fastGetDocs(query(usersCol, limit(100)), 'admin_users_fallback');
      const promises = usersSnap.docs.map(async (userDoc) => {
        const userData = userDoc.data();
        const userId = userDoc.id;
        try {
          const historyCol = collection(db, 'users', userId, 'quizHistory');
          const hSnap = await fastGetDocs(query(historyCol, limit(40)), `hist_fb_${userId}`);
          hSnap.forEach(hDoc => {
            const d = hDoc.data() as QuizResultRecord;
            const key = `${userId}_${d.id || hDoc.id}`;
            if (!resultMap.has(key)) {
              const entry: AdminUserQuizEntry = {
                ...d,
                id: d.id || hDoc.id,
                userId,
                subject: d.subject || d.config?.subject || 'Assessment',
                class: d.class || d.config?.class || 'NCERT',
                topics: d.topics || d.config?.topics || [],
                strength: d.strength || d.config?.strength || 'Medium',
                userDisplayName: userData.displayName || d.userName || undefined,
                userEmail: userData.email || undefined,
                userPhoto: userData.photoURL || undefined,
                date: d.date || getISTDateString(),
                timeIST: d.timeIST || (d.timestamp ? getISTTimeString(new Date(d.timestamp)) : '')
              };
              resultMap.set(key, entry);
              setDoc(doc(db, 'quizAssessments', key), sanitizeForFirestore(entry), { merge: true }).catch(() => {});
            }
          });
        } catch {
          // Ignored for individual user doc
        }
      });

      await Promise.allSettled(promises);
    } catch (usersErr) {
      console.warn('Tier 3 users subcollection fetch notice:', usersErr);
    }
  }

  // 4. Fourth Tier: Local browser history recovery (if running in browser)
  if (typeof window !== 'undefined') {
    try {
      const rawLocal = localStorage.getItem('uquiz_history');
      if (rawLocal) {
        const localList: QuizResultRecord[] = JSON.parse(rawLocal);
        if (Array.isArray(localList)) {
          localList.forEach(rec => {
            const userId = 'guest_local';
            const key = `${userId}_${rec.id}`;
            if (!resultMap.has(key) && !resultMap.has(`anonymous_${rec.id}`)) {
              const entry: AdminUserQuizEntry = {
                ...rec,
                id: rec.id,
                userId,
                subject: rec.subject || rec.config?.subject || 'Assessment',
                class: rec.class || rec.config?.class || 'NCERT',
                topics: rec.topics || rec.config?.topics || [],
                strength: rec.strength || rec.config?.strength || 'Medium',
                userDisplayName: rec.userName || 'Scholar (Local Session)',
                date: rec.date || getISTDateString(),
                timeIST: rec.timeIST || (rec.timestamp ? getISTTimeString(new Date(rec.timestamp)) : '')
              };
              resultMap.set(key, entry);
              setDoc(doc(db, 'quizAssessments', key), sanitizeForFirestore(entry), { merge: true }).catch(() => {});
            }
          });
        }
      }
    } catch (localErr) {
      // Ignored
    }
  }

  const allResults = Array.from(resultMap.values());
  return allResults.sort((a, b) => {
    const tA = a.timestamp || (a.date ? new Date(a.date).getTime() : 0);
    const tB = b.timestamp || (b.date ? new Date(b.date).getTime() : 0);
    return tB - tA;
  });
};

/**
 * Delete a user's quiz attempt as Admin
 */
export const adminDeleteUserQuizAttempt = async (userId: string, resultId: string): Promise<void> => {
  try {
    // 1. Delete from subcollection
    const ref = doc(db, 'users', userId, 'quizHistory', resultId);
    await deleteDoc(ref).catch(console.warn);

    // 2. Delete from top-level mirror
    const mirrorRef = doc(db, 'quizAssessments', `${userId}_${resultId}`);
    await deleteDoc(mirrorRef).catch(console.warn);
  } catch (error) {
    console.error('Admin delete user quiz attempt error:', error);
    throw error;
  }
};

/**
 * Real-time subscription to shared quizzes for Admin
 */
export const subscribeToSharedQuizzesForAdmin = (
  callback: (quizzes: SharedQuiz[]) => void
): Unsubscribe => {
  try {
    const sharedCol = collection(db, 'sharedQuizzes');
    const q = query(sharedCol, orderBy('timestamp', 'desc'), limit(100));
    return onSnapshot(q, (snapshot) => {
      const quizzes: SharedQuiz[] = [];
      snapshot.forEach(docSnap => {
        quizzes.push(docSnap.data() as SharedQuiz);
      });
      callback(quizzes);
    }, (error) => {
      console.warn('Admin shared quizzes snapshot error:', error);
      callback([]);
    });
  } catch (error) {
    console.error('Error subscribing to shared quizzes:', error);
    callback([]);
    return () => {};
  }
};

export const fetchAllSharedQuizzesForAdmin = async (): Promise<SharedQuiz[]> => {
  try {
    const sharedCol = collection(db, 'sharedQuizzes');
    const snapshot = await fastGetDocs(query(sharedCol, orderBy('timestamp', 'desc'), limit(60)), 'admin_shared');
    const quizzes: SharedQuiz[] = [];
    snapshot.forEach(docSnap => {
      quizzes.push(docSnap.data() as SharedQuiz);
    });
    return quizzes;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'sharedQuizzes');
    return [];
  }
};

export const deleteSharedQuizByAdmin = async (quizId: string): Promise<void> => {
  try {
    const quizRef = doc(db, 'sharedQuizzes', quizId);
    await deleteDoc(quizRef);
  } catch (error) {
    console.error('Admin delete shared quiz error:', error);
    throw error;
  }
};

/**
 * Delete a shared quiz (allowed if user is creator or admin)
 */
export const deleteSharedQuiz = async (
  quizId: string,
  userId?: string | null,
  isAdmin: boolean = false
): Promise<void> => {
  try {
    const quizRef = doc(db, 'sharedQuizzes', quizId);
    if (!isAdmin && userId) {
      const snap = await getDoc(quizRef);
      if (snap.exists()) {
        const data = snap.data() as SharedQuiz;
        if (data.creatorId !== userId) {
          throw new Error('Permission denied: You can only delete quizzes you created.');
        }
      }
    }
    await deleteDoc(quizRef);
  } catch (error) {
    console.error('Failed to delete shared quiz:', error);
    throw error;
  }
};

/**
 * Real-time subscription to public shared quizzes list for community tab
 */
export const subscribeToAllSharedQuizzes = (
  callback: (quizzes: SharedQuiz[]) => void
): Unsubscribe => {
  return subscribeToSharedQuizzesForAdmin(callback);
};


// ==========================================
// PUBLIC LEADERBOARD AGGREGATION (Real-Time)
// ==========================================

export interface LeaderboardResult {
  topUsers: LeaderboardUser[];
  currentUserRank: LeaderboardUser | null;
  totalParticipants: number;
  lastUpdated: string;
}

const processLeaderboardSnapshot = (
  snapshotDocs: any[],
  currentUserId?: string | null,
  sortBy: 'score' | 'quizzes' | 'accuracy' = 'score'
): LeaderboardResult => {
  const userList: LeaderboardUser[] = [];

  snapshotDocs.forEach((docSnap) => {
    const data = typeof docSnap.data === 'function' ? docSnap.data() : docSnap;
    const uid = docSnap.id || data.uid;
    const quizzesCompleted = extractNumericStat(data.quizzesCompleted ?? data.quizCount ?? data.quizzes, 0);
    const totalScore = extractNumericStat(data.totalScore ?? data.score ?? data.points, 0);
    const totalQuestionsAnswered = extractNumericStat(data.totalQuestionsAnswered ?? data.totalQuestions ?? (quizzesCompleted > 0 ? quizzesCompleted * 5 : 0), 0);

    let accuracy = 0;
    if (totalQuestionsAnswered > 0 && totalScore > 0) {
      accuracy = Math.min(100, Math.round((totalScore / totalQuestionsAnswered) * 100));
    } else if (quizzesCompleted > 0 && totalScore > 0) {
      accuracy = Math.min(100, Math.round((totalScore / (quizzesCompleted * 5)) * 100));
    }

    // Self-heal corrupted objects in background
    if (
      (data.totalScore && typeof data.totalScore === 'object' && !isFirestoreFieldValue(data.totalScore)) ||
      (data.quizzesCompleted && typeof data.quizzesCompleted === 'object' && !isFirestoreFieldValue(data.quizzesCompleted)) ||
      (data.totalQuestionsAnswered && typeof data.totalQuestionsAnswered === 'object' && !isFirestoreFieldValue(data.totalQuestionsAnswered))
    ) {
      if (docSnap.ref) {
        setDoc(docSnap.ref, {
          totalScore,
          quizzesCompleted,
          totalQuestionsAnswered
        }, { merge: true }).catch(() => {});
      }
    }

    let displayName = data.displayName || '';
    if (!displayName && data.email) {
      const [local, domain] = data.email.split('@');
      if (local.length > 2) {
        displayName = `${local[0]}***${local[local.length - 1]}@${domain || 'domain'}`;
      } else {
        displayName = `${local}***@${domain || 'domain'}`;
      }
    }
    if (!displayName) {
      displayName = `Scholar ${uid ? uid.substring(0, 4) : 'User'}`;
    }

    userList.push({
      rank: 0,
      uid,
      displayName,
      email: data.email || null,
      photoURL: data.photoURL || null,
      totalScore,
      quizzesCompleted,
      totalQuestionsAnswered,
      accuracy,
      lastActive: data.lastQuizAt || data.updatedAt || data.lastLoginAt || data.createdAt,
      isCurrentUser: currentUserId ? uid === currentUserId : false
    });
  });

  userList.sort((a, b) => {
    if (sortBy === 'quizzes') {
      if (b.quizzesCompleted !== a.quizzesCompleted) return b.quizzesCompleted - a.quizzesCompleted;
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return b.accuracy - a.accuracy;
    }
    if (sortBy === 'accuracy') {
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return b.quizzesCompleted - a.quizzesCompleted;
    }
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    return b.quizzesCompleted - a.quizzesCompleted;
  });

  userList.forEach((user, index) => {
    user.rank = index + 1;
  });

  const topUsers = userList.slice(0, 5);
  const currentUserRank = currentUserId 
    ? userList.find((u) => u.uid === currentUserId) || null 
    : null;

  return {
    topUsers,
    currentUserRank,
    totalParticipants: userList.length,
    lastUpdated: getISTTimeString()
  };
};

/**
 * Real-time subscription to Leaderboard rankings
 */
export const subscribeToLeaderboard = (
  currentUserId: string | null | undefined,
  sortBy: 'score' | 'quizzes' | 'accuracy',
  callback: (result: LeaderboardResult) => void
): Unsubscribe => {
  try {
    const cached = getCachedLeaderboard(sortBy);
    if (cached) {
      callback(cached);
    }
    const usersCol = collection(db, 'users');
    const lbQuery = query(usersCol, limit(200));
    return onSnapshot(lbQuery, (snapshot) => {
      const result = processLeaderboardSnapshot(snapshot.docs, currentUserId, sortBy);
      writeLocalCache(`uquiz_swr_lb_${sortBy}`, result);
      callback(result);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
      fetchLeaderboardTopUsers(currentUserId, sortBy).then(callback);
    });
  } catch (error) {
    console.error('Error setting up leaderboard subscription:', error);
    fetchLeaderboardTopUsers(currentUserId, sortBy).then(callback);
    return () => {};
  }
};

export const fetchLeaderboardTopUsers = async (
  currentUserId?: string | null,
  sortBy: 'score' | 'quizzes' | 'accuracy' = 'score'
): Promise<LeaderboardResult> => {
  try {
    const usersCol = collection(db, 'users');
    const snapshot = await fastGetDocs(query(usersCol, limit(200)), `lb_${sortBy}`);
    const result = processLeaderboardSnapshot(snapshot.docs, currentUserId, sortBy);
    writeLocalCache(`uquiz_swr_lb_${sortBy}`, result);
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
    return (
      getCachedLeaderboard(sortBy) || {
        topUsers: [],
        currentUserRank: null,
        totalParticipants: 0,
        lastUpdated: getISTTimeString(),
      }
    );
  }
};

/**
 * Public Real-time Study Room Chat
 */

export const sendPublicChatMessage = async (
  user: UserProfile,
  messageText: string,
  subjectTag: string = 'General',
  imageUrl?: string,
  imageName?: string,
  customMessageId?: string,
  replyTo?: ChatReplyQuote
): Promise<ChatMessage> => {
  if (!user || !user.uid) {
    throw new Error('You must be signed in to participate in the public study chat.');
  }

  const trimmed = (messageText || '').trim();
  if (!trimmed && !imageUrl) {
    throw new Error('Please enter a message or attach an image to share.');
  }

  if (trimmed.length > 2000) {
    throw new Error('Message exceeds the 2000 character limit.');
  }

  const messageId = customMessageId || `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const chatMsg: ChatMessage = {
    id: messageId,
    userId: user.uid,
    userName: user.displayName || 'Anonymous Scholar',
    userUsername: user.username || undefined,
    userPhoto: user.photoURL || null,
    message: trimmed,
    timestamp: Date.now(),
    createdAt: new Date().toISOString(),
    subjectTag: subjectTag || 'General',
    ...(imageUrl ? { imageUrl } : {}),
    ...(imageName ? { imageName } : {}),
    ...(replyTo ? { replyTo } : {})
  };

  const msgRef = doc(db, 'publicChat', messageId);
  await setDoc(msgRef, sanitizeForFirestore(chatMsg));

  // Automatically record attendance for participating in study chat
  if (user && user.uid) {
    recordAttendance(user, 'chat_interaction', {
      subject: `Community Chat: ${subjectTag}`
    }).catch(console.warn);
  }

  return chatMsg;
};

export const listenToPublicChat = (
  callback: (messages: ChatMessage[]) => void,
  limitCount: number = 80
): Unsubscribe => {
  try {
    const chatCol = collection(db, 'publicChat');
    const q = query(chatCol, orderBy('timestamp', 'desc'), limit(limitCount));

    return onSnapshot(q, (snapshot) => {
      const msgs: ChatMessage[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as ChatMessage;
        msgs.push({
          ...data,
          id: docSnap.id
        });
      });
      // Sort in chronological order (oldest first) so chat reads naturally top-to-bottom
      msgs.sort((a, b) => a.timestamp - b.timestamp);
      callback(msgs);
    }, (err) => {
      console.warn('Public Chat onSnapshot error:', err);
    });
  } catch (err) {
    console.error('Failed to set up public chat listener:', err);
    return () => {};
  }
};

export const deletePublicChatMessage = async (messageId: string): Promise<void> => {
  const msgRef = doc(db, 'publicChat', messageId);
  await deleteDoc(msgRef);
};

export const togglePublicChatReaction = async (
  messageId: string,
  emoji: string,
  userId: string
): Promise<void> => {
  try {
    const msgRef = doc(db, 'publicChat', messageId);
    const snap = await getDoc(msgRef);
    if (!snap.exists()) return;
    const data = snap.data() as ChatMessage;
    const currentReactions = data.reactions || {};
    const usersForEmoji = currentReactions[emoji] || [];
    
    let updatedUsers: string[];
    if (usersForEmoji.includes(userId)) {
      updatedUsers = usersForEmoji.filter(id => id !== userId);
    } else {
      updatedUsers = [...usersForEmoji, userId];
    }
    
    const updatedReactions = { ...currentReactions };
    if (updatedUsers.length === 0) {
      delete updatedReactions[emoji];
    } else {
      updatedReactions[emoji] = updatedUsers;
    }
    
    await updateDoc(msgRef, { reactions: updatedReactions });
  } catch (err) {
    console.error('Failed to toggle chat reaction:', err);
  }
};

// ==========================================
// P2P 1-ON-1 DIRECT SCHOLAR CHAT
// ==========================================

export const getP2PConversationId = (uid1: string, uid2: string): string => {
  return [uid1, uid2].sort().join('_');
};

export const ensureP2PConversation = async (
  currentUser: UserProfile,
  peerUser: { uid: string; displayName?: string | null; username?: string | null; photoURL?: string | null }
): Promise<P2PConversation> => {
  if (!currentUser?.uid || !peerUser?.uid) {
    throw new Error('Both scholars must be identified to start direct messaging.');
  }

  const conversationId = getP2PConversationId(currentUser.uid, peerUser.uid);
  const convRef = doc(db, 'p2pConversations', conversationId);
  const snap = await getDoc(convRef);

  const myParticipant: P2PParticipant = {
    uid: currentUser.uid,
    displayName: currentUser.displayName || 'Scholar',
    username: currentUser.username || sanitizeUsernameCandidate(currentUser.displayName || 'scholar'),
    photoURL: currentUser.photoURL || null
  };

  const peerParticipant: P2PParticipant = {
    uid: peerUser.uid,
    displayName: peerUser.displayName || 'Scholar',
    username: peerUser.username || sanitizeUsernameCandidate(peerUser.displayName || 'scholar'),
    photoURL: peerUser.photoURL || null
  };

  if (snap.exists()) {
    const existing = snap.data() as P2PConversation;
    const updatedParticipants = {
      ...existing.participants,
      [currentUser.uid]: myParticipant,
      [peerUser.uid]: peerParticipant
    };
    await updateDoc(convRef, {
      participants: updatedParticipants,
      updatedAt: new Date().toISOString()
    });
    return {
      ...existing,
      id: conversationId,
      participants: updatedParticipants
    };
  }

  const newConvo: P2PConversation = {
    id: conversationId,
    participantIds: [currentUser.uid, peerUser.uid],
    participants: {
      [currentUser.uid]: myParticipant,
      [peerUser.uid]: peerParticipant
    },
    lastMessage: 'Direct chat opened',
    lastMessageSenderId: currentUser.uid,
    lastMessageTimestamp: Date.now(),
    unreadCounts: {
      [currentUser.uid]: 0,
      [peerUser.uid]: 0
    },
    updatedAt: new Date().toISOString()
  };

  await setDoc(convRef, sanitizeForFirestore(newConvo));
  return newConvo;
};

export const sendP2PMessage = async (params: {
  conversationId: string;
  currentUser: UserProfile;
  peerUser: { uid: string; displayName?: string | null; username?: string | null; photoURL?: string | null };
  messageText: string;
  imageUrl?: string;
  imageName?: string;
  customMessageId?: string;
  replyTo?: ChatReplyQuote;
}): Promise<P2PMessage> => {
  const { conversationId, currentUser, peerUser, messageText, imageUrl, imageName, customMessageId, replyTo } = params;

  if (!currentUser || !currentUser.uid) {
    throw new Error('Authentication required to send message.');
  }

  const trimmed = (messageText || '').trim();
  if (!trimmed && !imageUrl) {
    throw new Error('Please enter text or attach an image.');
  }

  if (trimmed.length > 3000) {
    throw new Error('Direct message exceeds 3000 character limit.');
  }

  const messageId = customMessageId || `p2p_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const messageData: P2PMessage = {
    id: messageId,
    conversationId,
    senderId: currentUser.uid,
    senderName: currentUser.displayName || 'Scholar',
    senderUsername: currentUser.username || undefined,
    senderPhoto: currentUser.photoURL || null,
    recipientId: peerUser.uid,
    message: trimmed,
    ...(imageUrl ? { imageUrl } : {}),
    ...(imageName ? { imageName } : {}),
    ...(replyTo ? { replyTo } : {}),
    timestamp: Date.now(),
    createdAt: new Date().toISOString(),
    read: false
  };

  // Save message in subcollection
  const msgRef = doc(db, 'p2pConversations', conversationId, 'messages', messageId);
  await setDoc(msgRef, sanitizeForFirestore(messageData));

  // Update conversation parent metadata
  const convRef = doc(db, 'p2pConversations', conversationId);
  const preview = imageUrl ? (trimmed ? `📷 ${trimmed}` : '📷 Image Attachment') : trimmed;
  await setDoc(convRef, {
    id: conversationId,
    participantIds: [currentUser.uid, peerUser.uid],
    lastMessage: preview.slice(0, 100),
    lastMessageSenderId: currentUser.uid,
    lastMessageTimestamp: Date.now(),
    updatedAt: new Date().toISOString(),
    unreadCounts: {
      [peerUser.uid]: increment(1)
    }
  }, { merge: true });

  // Record chat interaction attendance
  recordAttendance(currentUser, 'chat_interaction', {
    subject: 'Direct Scholar Chat'
  }).catch(console.warn);

  return messageData;
};

export const listenToP2PConversations = (
  userId: string,
  callback: (conversations: P2PConversation[]) => void
): Unsubscribe => {
  try {
    const colRef = collection(db, 'p2pConversations');
    const q = query(
      colRef,
      where('participantIds', 'array-contains', userId),
      limit(50)
    );

    return onSnapshot(q, (snap) => {
      const list: P2PConversation[] = [];
      snap.forEach((d) => {
        list.push({ ...d.data(), id: d.id } as P2PConversation);
      });
      // Sort client-side by lastMessageTimestamp descending
      list.sort((a, b) => (b.lastMessageTimestamp || 0) - (a.lastMessageTimestamp || 0));
      callback(list);
    }, (err) => {
      console.warn('P2P Conversations listener error:', err);
      callback([]);
    });
  } catch (err) {
    console.error('Failed to listen to P2P conversations:', err);
    return () => {};
  }
};

/**
 * Admin: Listen to all P2P conversations across the entire platform
 */
export const listenToAllP2PConversationsForAdmin = (
  callback: (conversations: P2PConversation[]) => void,
  limitCount: number = 100
): Unsubscribe => {
  try {
    const colRef = collection(db, 'p2pConversations');
    const q = query(colRef, limit(limitCount));

    return onSnapshot(q, (snap) => {
      const list: P2PConversation[] = [];
      snap.forEach((d) => {
        list.push({ ...d.data(), id: d.id } as P2PConversation);
      });
      list.sort((a, b) => (b.lastMessageTimestamp || 0) - (a.lastMessageTimestamp || 0));
      callback(list);
    }, (err) => {
      console.warn('Admin All P2P Conversations listener error:', err);
      callback([]);
    });
  } catch (err) {
    console.error('Failed to listen to all P2P conversations for admin:', err);
    return () => {};
  }
};

/**
 * Admin: Delete an entire P2P conversation and clean up references
 */
export const adminDeleteP2PConversation = async (conversationId: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, 'p2pConversations', conversationId));
  } catch (err) {
    console.error('Failed to delete P2P conversation by admin:', err);
    throw err;
  }
};

/**
 * Delete a P2P conversation (for scholar or admin)
 */
export const deleteP2PConversation = async (conversationId: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, 'p2pConversations', conversationId));
  } catch (err) {
    console.error('Failed to delete P2P conversation:', err);
    throw err;
  }
};

export const listenToP2PMessages = (
  conversationId: string,
  callback: (messages: P2PMessage[]) => void,
  limitCount: number = 80
): Unsubscribe => {
  try {
    const colRef = collection(db, 'p2pConversations', conversationId, 'messages');
    const q = query(colRef, orderBy('timestamp', 'desc'), limit(limitCount));

    return onSnapshot(q, (snap) => {
      const msgs: P2PMessage[] = [];
      snap.forEach((d) => {
        msgs.push({ ...d.data(), id: d.id } as P2PMessage);
      });
      msgs.sort((a, b) => a.timestamp - b.timestamp);
      callback(msgs);
    }, (err) => {
      console.warn('P2P Messages onSnapshot error:', err);
    });
  } catch (err) {
    console.error('Failed to listen to P2P messages:', err);
    return () => {};
  }
};

export const markP2PConversationAsRead = async (
  conversationId: string,
  currentUserId: string
): Promise<void> => {
  try {
    const convRef = doc(db, 'p2pConversations', conversationId);
    await updateDoc(convRef, {
      [`unreadCounts.${currentUserId}`]: 0
    });
  } catch (err) {
    // Non-fatal
  }
};

export const deleteP2PMessage = async (
  conversationId: string,
  messageId: string
): Promise<void> => {
  const msgRef = doc(db, 'p2pConversations', conversationId, 'messages', messageId);
  await deleteDoc(msgRef);
};

export const toggleP2PMessageReaction = async (
  conversationId: string,
  messageId: string,
  emoji: string,
  userId: string
): Promise<void> => {
  try {
    const msgRef = doc(db, 'p2pConversations', conversationId, 'messages', messageId);
    const snap = await getDoc(msgRef);
    if (!snap.exists()) return;
    const data = snap.data() as P2PMessage;
    const currentReactions = data.reactions || {};
    const usersForEmoji = currentReactions[emoji] || [];

    let updatedUsers: string[];
    if (usersForEmoji.includes(userId)) {
      updatedUsers = usersForEmoji.filter(id => id !== userId);
    } else {
      updatedUsers = [...usersForEmoji, userId];
    }

    const updatedReactions = { ...currentReactions };
    if (updatedUsers.length === 0) {
      delete updatedReactions[emoji];
    } else {
      updatedReactions[emoji] = updatedUsers;
    }

    await updateDoc(msgRef, { reactions: updatedReactions });
  } catch (err) {
    console.error('Failed to toggle P2P reaction:', err);
  }
};

export const searchScholars = async (
  searchTerm: string,
  currentUserId: string
): Promise<UserProfile[]> => {
  const term = (searchTerm || '').trim().toLowerCase().replace(/^@/, '');
  if (!term || term.length < 1) return [];

  try {
    const results: UserProfile[] = [];
    const seenUids = new Set<string>([currentUserId]);

    // Search users by usernameLower
    const usersCol = collection(db, 'users');
    const q1 = query(
      usersCol,
      where('usernameLower', '>=', term),
      where('usernameLower', '<=', term + '\uf8ff'),
      limit(10)
    );
    const snap1 = await getDocs(q1);
    snap1.forEach((d) => {
      if (!seenUids.has(d.id)) {
        seenUids.add(d.id);
        results.push({ ...d.data(), uid: d.id } as UserProfile);
      }
    });

    // Also check attendance recent check-ins if few results
    if (results.length < 8) {
      const attCol = collection(db, 'attendance');
      const q2 = query(attCol, orderBy('timestamp', 'desc'), limit(30));
      const snap2 = await getDocs(q2);
      snap2.forEach((d) => {
        const att = d.data();
        if (att.userId && !seenUids.has(att.userId)) {
          const matchName = (att.displayName || '').toLowerCase().includes(term);
          if (matchName) {
            seenUids.add(att.userId);
            results.push({
              uid: att.userId,
              displayName: att.displayName,
              photoURL: att.photoURL,
              currentStreak: att.currentStreak,
              email: null
            });
          }
        }
      });
    }

    return results;
  } catch (err) {
    console.warn('searchScholars error:', err);
    return [];
  }
};

export const getRecentActiveScholars = async (
  currentUserId: string,
  limitCount: number = 15
): Promise<UserProfile[]> => {
  try {
    const attCol = collection(db, 'attendance');
    const q = query(attCol, orderBy('timestamp', 'desc'), limit(35));
    const snap = await fastGetDocs(q, 'recent_scholars');
    const scholars: UserProfile[] = [];
    const seenUids = new Set<string>([currentUserId]);

    for (const d of snap.docs) {
      const data = d.data();
      if (data.userId && !seenUids.has(data.userId)) {
        seenUids.add(data.userId);
        scholars.push({
          uid: data.userId,
          displayName: data.displayName || 'Scholar',
          photoURL: data.photoURL || null,
          currentStreak: data.currentStreak || 1,
          email: null
        });
        if (scholars.length >= limitCount) break;
      }
    }

    // Parallelize username enrichment (eliminates N+1 sequential latency)
    await Promise.all(
      scholars.map(async (s) => {
        try {
          const uSnap = await fastGetDoc(doc(db, 'users', s.uid));
          if (uSnap.exists()) {
            const uData = uSnap.data();
            if (uData.username) {
              s.username = uData.username;
            }
          }
        } catch {
          // continue
        }
      })
    );

    return scholars;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'attendance');
    return [];
  }
};

// ==========================================
// SYSTEM MAINTENANCE MODE
// ==========================================

export const listenToMaintenanceMode = (
  callback: (config: MaintenanceConfig) => void
): Unsubscribe => {
  try {
    const docRef = doc(db, 'system', 'maintenance');
    return onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        callback(snapshot.data() as MaintenanceConfig);
      } else {
        // Default: maintenance inactive
        callback({ isActive: false });
      }
    }, (err) => {
      console.warn('Maintenance mode onSnapshot error:', err);
      callback({ isActive: false });
    });
  } catch (err) {
    console.error('Failed to listen to maintenance mode:', err);
    return () => {};
  }
};

export const updateMaintenanceMode = async (
  config: Partial<MaintenanceConfig>
): Promise<void> => {
  try {
    const docRef = doc(db, 'system', 'maintenance');
    await setDoc(docRef, {
      ...config,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    console.error('Update maintenance mode error:', error);
    throw error;
  }
};

/**
 * Admin: Update maintenance status for an individual platform feature or button
 */
export const updateFeatureMaintenanceMode = async (
  featureKey: FeatureKey,
  isUnderMaintenance: boolean,
  message?: string
): Promise<void> => {
  try {
    const docRef = doc(db, 'system', 'maintenance');
    await setDoc(docRef, {
      features: {
        [featureKey]: {
          isUnderMaintenance,
          message: message || '',
          updatedAt: new Date().toISOString(),
          updatedBy: 'Admin'
        }
      },
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    console.error(`Failed to update feature maintenance for ${featureKey}:`, error);
    throw error;
  }
};

/**
 * Admin: Bulk set all platform features maintenance mode
 */
export const bulkUpdateFeatureMaintenanceMode = async (
  isUnderMaintenance: boolean,
  featureKeys: FeatureKey[]
): Promise<void> => {
  try {
    const docRef = doc(db, 'system', 'maintenance');
    const featuresPayload: Record<string, any> = {};
    for (const key of featureKeys) {
      featuresPayload[key] = {
        isUnderMaintenance,
        updatedAt: new Date().toISOString(),
        updatedBy: 'Admin'
      };
    }
    await setDoc(docRef, {
      features: featuresPayload,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    console.error('Failed to bulk update feature maintenance:', error);
    throw error;
  }
};

// ==========================================
// ADMIN GOD-MODE CONTROLS & MANAGEMENT
// ==========================================

/**
 * Admin: Delete a single user and their subcollections
 */
export const adminDeleteUser = async (userId: string): Promise<void> => {
  try {
    // Delete user doc
    const userRef = doc(db, 'users', userId);
    await deleteDoc(userRef);

    // Delete attendance records for this user
    const attCol = collection(db, 'attendance');
    const q = query(attCol, where('userId', '==', userId));
    const attSnap = await getDocs(q);
    const batch = writeBatch(db);
    attSnap.forEach(d => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    console.error('Admin delete user error:', error);
    throw error;
  }
};

/**
 * Admin: Delete ALL users across the platform
 */
export const adminDeleteAllUsers = async (): Promise<number> => {
  try {
    const usersCol = collection(db, 'users');
    const snap = await getDocs(usersCol);
    const batch = writeBatch(db);
    let count = 0;
    snap.forEach(d => {
      batch.delete(d.ref);
      count++;
    });
    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (error) {
    console.error('Admin delete all users error:', error);
    throw error;
  }
};

/**
 * Admin: Delete a single attendance record
 */
export const adminDeleteAttendanceRecord = async (recordId: string): Promise<void> => {
  try {
    const ref = doc(db, 'attendance', recordId);
    await deleteDoc(ref);
  } catch (error) {
    console.error('Admin delete attendance record error:', error);
    throw error;
  }
};

/**
 * Admin: Delete ALL attendance records
 */
export const adminDeleteAllAttendanceRecords = async (): Promise<number> => {
  try {
    const col = collection(db, 'attendance');
    const snap = await getDocs(col);
    const batch = writeBatch(db);
    let count = 0;
    snap.forEach(d => {
      batch.delete(d.ref);
      count++;
    });
    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (error) {
    console.error('Admin delete all attendance error:', error);
    throw error;
  }
};

/**
 * Admin: Delete a shared challenge quiz
 */
export const adminDeleteSharedQuiz = async (quizId: string): Promise<void> => {
  try {
    const ref = doc(db, 'sharedQuizzes', quizId);
    await deleteDoc(ref);
  } catch (error) {
    console.error('Admin delete shared quiz error:', error);
    throw error;
  }
};

/**
 * Admin: Delete ALL shared challenge quizzes
 */
export const adminDeleteAllSharedQuizzes = async (): Promise<number> => {
  try {
    const col = collection(db, 'sharedQuizzes');
    const snap = await getDocs(col);
    const batch = writeBatch(db);
    let count = 0;
    snap.forEach(d => {
      batch.delete(d.ref);
      count++;
    });
    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (error) {
    console.error('Admin delete all shared quizzes error:', error);
    throw error;
  }
};

/**
 * Admin: Delete ALL public chat messages
 */
export const adminDeleteAllPublicChatMessages = async (): Promise<number> => {
  try {
    const col = collection(db, 'publicChat');
    const snap = await getDocs(col);
    const batch = writeBatch(db);
    let count = 0;
    snap.forEach(d => {
      batch.delete(d.ref);
      count++;
    });
    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (error) {
    console.error('Admin delete all public chat error:', error);
    throw error;
  }
};

/**
 * Admin: Reset all scholar statistics and leaderboard scores
 */
export const adminResetAllLeaderboards = async (): Promise<number> => {
  try {
    const usersCol = collection(db, 'users');
    const snap = await getDocs(usersCol);
    const batch = writeBatch(db);
    let count = 0;
    snap.forEach(d => {
      batch.update(d.ref, {
        totalScore: 0,
        quizzesCompleted: 0,
        totalQuestionsAnswered: 0,
        currentStreak: 0
      });
      count++;
    });
    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (error) {
    console.error('Admin reset leaderboards error:', error);
    throw error;
  }
};

/**
 * Admin: Ban or Unban a user
 */
export const adminBanUser = async (
  userId: string,
  isBanned: boolean,
  banReason?: string
): Promise<void> => {
  try {
    const userRef = doc(db, 'users', userId);
    await setDoc(userRef, {
      isBanned,
      banReason: isBanned ? (banReason || 'Administrative suspension') : null,
      bannedAt: isBanned ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (error) {
    console.error('Admin ban user error:', error);
    throw error;
  }
};

/**
 * Submit user feedback or bug report to Firestore
 */
export const submitUserFeedback = async (
  feedbackData: {
    category: FeedbackCategory;
    title: string;
    description: string;
    severity: FeedbackSeverity;
    relatedSubject?: string;
    relatedClass?: string;
    deviceInfo?: string;
  },
  userProfile: UserProfile
): Promise<string> => {
  try {
    const feedbackId = `fb_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newFeedback: Record<string, any> = {
      id: feedbackId,
      userId: userProfile.uid,
      userDisplayName: userProfile.displayName || 'Scholar',
      userEmail: userProfile.email || null,
      userPhoto: userProfile.photoURL || null,
      category: feedbackData.category,
      title: feedbackData.title.trim(),
      description: feedbackData.description.trim(),
      severity: feedbackData.severity,
      status: 'open',
      createdAt: new Date().toISOString(),
      timestamp: Date.now(),
      timeIST: getISTTimeString(),
      date: getISTDateString()
    };

    if (feedbackData.relatedSubject && feedbackData.relatedSubject.trim()) {
      newFeedback.relatedSubject = feedbackData.relatedSubject.trim();
    }
    if (feedbackData.relatedClass && feedbackData.relatedClass.trim()) {
      newFeedback.relatedClass = feedbackData.relatedClass.trim();
    }
    if (feedbackData.deviceInfo && feedbackData.deviceInfo.trim()) {
      newFeedback.deviceInfo = feedbackData.deviceInfo.trim();
    } else if (typeof navigator !== 'undefined') {
      newFeedback.deviceInfo = `${navigator.userAgent} (${window.innerWidth}x${window.innerHeight})`;
    }

    const feedbackDocRef = doc(db, 'feedbacks', feedbackId);
    await setDoc(feedbackDocRef, newFeedback);
    return feedbackId;
  } catch (error) {
    console.error('Failed to submit user feedback:', error);
    throw error;
  }
};

/**
 * Fetch all feedbacks submitted by a specific user
 */
export const fetchUserFeedbacks = async (userId: string): Promise<UserFeedback[]> => {
  try {
    const colRef = collection(db, 'feedbacks');
    const snapshot = await fastGetDocs(query(colRef, where('userId', '==', userId), limit(60)), `fb_${userId}`);
    const list: UserFeedback[] = [];
    snapshot.forEach(d => {
      const data = d.data() as UserFeedback;
      list.push({ ...data, id: data.id || d.id });
    });
    return list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `feedbacks/${userId}`);
    return [];
  }
};

/**
 * Real-time listener for user's own submitted feedbacks
 */
export const listenToUserFeedbacks = (
  userId: string,
  callback: (feedbacks: UserFeedback[]) => void
): Unsubscribe => {
  try {
    const colRef = collection(db, 'feedbacks');
    return onSnapshot(query(colRef, where('userId', '==', userId), limit(60)), (snapshot) => {
      const list: UserFeedback[] = [];
      snapshot.forEach(d => {
        const data = d.data() as UserFeedback;
        list.push({ ...data, id: data.id || d.id });
      });
      list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      callback(list);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, `feedbacks/${userId}`);
      fetchUserFeedbacks(userId).then(callback).catch(() => callback([]));
    });
  } catch (error) {
    console.error('Failed to subscribe to user feedbacks:', error);
    fetchUserFeedbacks(userId).then(callback).catch(() => callback([]));
    return () => {};
  }
};

/**
 * Admin: Real-time listener for ALL submitted feedbacks & bug reports
 */
export const listenToAllFeedbacksForAdmin = (
  callback: (feedbacks: UserFeedback[]) => void
): Unsubscribe => {
  try {
    const colRef = collection(db, 'feedbacks');
    return onSnapshot(query(colRef, limit(200)), (snapshot) => {
      const list: UserFeedback[] = [];
      snapshot.forEach(d => {
        const data = d.data() as UserFeedback;
        list.push({ ...data, id: data.id || d.id });
      });
      list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      callback(list);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'feedbacks');
      fetchAllFeedbacksForAdmin().then(callback).catch(() => callback([]));
    });
  } catch (error) {
    console.error('Failed to listen to all feedbacks for admin:', error);
    fetchAllFeedbacksForAdmin().then(callback).catch(() => callback([]));
    return () => {};
  }
};

/**
 * Admin: Fetch all submitted feedbacks
 */
export const fetchAllFeedbacksForAdmin = async (): Promise<UserFeedback[]> => {
  try {
    const colRef = collection(db, 'feedbacks');
    const snapshot = await fastGetDocs(query(colRef, limit(200)), 'admin_feedbacks');
    const list: UserFeedback[] = [];
    snapshot.forEach(d => {
      const data = d.data() as UserFeedback;
      list.push({ ...data, id: data.id || d.id });
    });
    return list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'feedbacks');
    return [];
  }
};

/**
 * Admin: Update status and add notes to a feedback or bug report
 */
export const adminUpdateFeedbackStatus = async (
  feedbackId: string,
  status: FeedbackStatus,
  adminNotes?: string,
  resolvedBy?: string
): Promise<void> => {
  try {
    const docRef = doc(db, 'feedbacks', feedbackId);
    const updateData: Record<string, any> = {
      status
    };
    if (adminNotes !== undefined && adminNotes !== null) {
      updateData.adminNotes = adminNotes;
    }
    if (status === 'resolved') {
      updateData.resolvedAt = new Date().toISOString();
      updateData.resolvedBy = resolvedBy || 'Administrator';
    }
    await setDoc(docRef, updateData, { merge: true });
  } catch (error) {
    console.error('Failed to update feedback status:', error);
    throw error;
  }
};

/**
 * Admin: Delete a single feedback record
 */
export const adminDeleteFeedback = async (feedbackId: string): Promise<void> => {
  try {
    const docRef = doc(db, 'feedbacks', feedbackId);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Failed to delete feedback record:', error);
    throw error;
  }
};

/**
 * Admin: Delete all feedback records
 */
export const adminDeleteAllFeedbacks = async (): Promise<number> => {
  try {
    const colRef = collection(db, 'feedbacks');
    const snap = await getDocs(colRef);
    const batch = writeBatch(db);
    let count = 0;
    snap.forEach(d => {
      batch.delete(d.ref);
      count++;
    });
    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (error) {
    console.error('Failed to delete all feedbacks:', error);
    throw error;
  }
};

/**
 * Admin: Purge only resolved / closed feedback records
 */
export const adminPurgeResolvedFeedbacks = async (): Promise<number> => {
  try {
    const colRef = collection(db, 'feedbacks');
    const snap = await getDocs(colRef);
    const batch = writeBatch(db);
    let count = 0;
    snap.forEach(d => {
      const data = d.data() as UserFeedback;
      if (data.status === 'resolved' || data.status === 'closed') {
        batch.delete(d.ref);
        count++;
      }
    });
    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (error) {
    console.error('Failed to purge resolved feedbacks:', error);
    throw error;
  }
};

// ============================================================================
// SECURITY INCIDENTS & ANTI-TAMPER ALERTS ENGINE
// ============================================================================

/**
 * Report a security incident, anomaly or tamper attempt directly to Firestore
 * to immediately inform administrators in real time.
 */
export const reportSecurityIncident = async (
  incidentData: Omit<SecurityIncident, 'id' | 'timestamp' | 'timeIST' | 'date' | 'status'>
): Promise<string> => {
  const alertId = `sec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = Date.now();
  const timeIST = getISTTimeString();
  const date = getISTDateString();

  const record: SecurityIncident = {
    id: alertId,
    ...incidentData,
    status: 'unreviewed',
    timestamp: now,
    timeIST,
    date
  };

  try {
    const docRef = doc(db, 'securityAlerts', alertId);
    await setDoc(docRef, record);
    console.warn(`[SECURITY ALERT REPORTED] ${record.title} (${record.severity.toUpperCase()})`);
    return alertId;
  } catch (error) {
    console.error('Failed to persist security alert to Firestore:', error);
    // Fallback: preserve in localStorage so administrator can still inspect if offline
    try {
      const existing = JSON.parse(localStorage.getItem('uquiz_local_security_alerts') || '[]');
      existing.unshift(record);
      localStorage.setItem('uquiz_local_security_alerts', JSON.stringify(existing.slice(0, 50)));
    } catch {
      // ignore
    }
    return alertId;
  }
};

/**
 * Admin: Real-time listener for all security incidents & anti-tamper alerts
 */
export const listenToSecurityAlertsForAdmin = (
  callback: (incidents: SecurityIncident[]) => void
): Unsubscribe => {
  try {
    const colRef = collection(db, 'securityAlerts');
    return onSnapshot(query(colRef, limit(200)), (snapshot) => {
      const list: SecurityIncident[] = [];
      snapshot.forEach(d => {
        const data = d.data() as SecurityIncident;
        list.push({ ...data, id: data.id || d.id });
      });
      list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      callback(list);
    }, (err) => {
      console.warn('listenToSecurityAlertsForAdmin snapshot notice:', err);
      fetchAllSecurityAlertsForAdmin().then(callback).catch(() => callback([]));
    });
  } catch (error) {
    console.error('Failed to subscribe to security alerts:', error);
    fetchAllSecurityAlertsForAdmin().then(callback).catch(() => callback([]));
    return () => {};
  }
};

export const listenToSecurityAlerts = listenToSecurityAlertsForAdmin;

/**
 * Admin: Fetch all security alerts
 */
export const fetchAllSecurityAlertsForAdmin = async (): Promise<SecurityIncident[]> => {
  try {
    const colRef = collection(db, 'securityAlerts');
    const snapshot = await fastGetDocs(query(colRef, limit(200)), 'admin_security_alerts');
    const list: SecurityIncident[] = [];
    snapshot.forEach(d => {
      const data = d.data() as SecurityIncident;
      list.push({ ...data, id: data.id || d.id });
    });
    list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'securityAlerts');
    try {
      const local = JSON.parse(localStorage.getItem('uquiz_local_security_alerts') || '[]');
      return local;
    } catch {
      return [];
    }
  }
};

/**
 * Admin: Update status of a security incident
 */
export const adminUpdateSecurityAlertStatus = async (
  alertId: string,
  status: SecurityStatus,
  adminNotes?: string,
  resolvedBy?: string
): Promise<void> => {
  try {
    const docRef = doc(db, 'securityAlerts', alertId);
    const updateData: Record<string, any> = { status };
    if (adminNotes !== undefined) {
      updateData.adminNotes = adminNotes;
    }
    if (status === 'resolved' || status === 'dismissed') {
      updateData.resolvedAt = new Date().toISOString();
      updateData.resolvedBy = resolvedBy || 'Administrator';
    }
    await setDoc(docRef, updateData, { merge: true });
  } catch (error) {
    console.error('Failed to update security alert status:', error);
    throw error;
  }
};

/**
 * Admin: Delete a single security alert
 */
export const adminDeleteSecurityAlert = async (alertId: string): Promise<void> => {
  try {
    const docRef = doc(db, 'securityAlerts', alertId);
    await deleteDoc(docRef);
  } catch (error) {
    console.error('Failed to delete security alert:', error);
    throw error;
  }
};

/**
 * Admin: Delete all security alerts
 */
export const adminDeleteAllSecurityAlerts = async (): Promise<number> => {
  try {
    const colRef = collection(db, 'securityAlerts');
    const snap = await getDocs(colRef);
    const batch = writeBatch(db);
    let count = 0;
    snap.forEach(d => {
      batch.delete(d.ref);
      count++;
    });
    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (error) {
    console.error('Failed to delete all security alerts:', error);
    throw error;
  }
};

/**
 * Admin: Purge resolved or dismissed security alerts
 */
export const adminPurgeResolvedSecurityAlerts = async (): Promise<number> => {
  try {
    const colRef = collection(db, 'securityAlerts');
    const snap = await getDocs(colRef);
    const batch = writeBatch(db);
    let count = 0;
    snap.forEach(d => {
      const data = d.data() as SecurityIncident;
      if (data.status === 'resolved' || data.status === 'dismissed') {
        batch.delete(d.ref);
        count++;
      }
    });
    if (count > 0) {
      await batch.commit();
    }
    return count;
  } catch (error) {
    console.error('Failed to purge resolved security alerts:', error);
    throw error;
  }
};

// ============================================================================
// CLASS 9-12 MONTHLY AUTO-UPDATED CATALOGUE STORAGE (Sharded in /system)
// ============================================================================

export interface SeniorCatalogueCloudMeta {
  lastSyncedAt?: string;
  lastSyncedTimestamp: number;
  nextSyncTimestamp: number;
  syncLockUntil?: number;
  syncLockHolder?: string;
  syncSourceUrl?: string;
  includedBookCount?: number;
  chapterSlotCount?: number;
  metadata?: any;
  coverageGaps?: any[];
  subjectNotes?: any[];
  updatedAt?: string;
}

export const fetchSeniorCatalogueMetaFromCloud = async (): Promise<SeniorCatalogueCloudMeta | null> => {
  const path = 'system/seniorCatalogue_meta';
  try {
    const ref = doc(db, 'system', 'seniorCatalogue_meta');
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return snap.data() as SeniorCatalogueCloudMeta;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
};

export const fetchSeniorCatalogueShardsFromCloud = async (): Promise<any[] | null> => {
  try {
    const classNums = [9, 10, 11, 12];
    const snaps = await Promise.all(
      classNums.map((cls) => getDoc(doc(db, 'system', `seniorCatalogue_c${cls}`)))
    );
    const books: any[] = [];
    let hasAnyShard = false;
    for (const snap of snaps) {
      if (snap.exists()) {
        hasAnyShard = true;
        const data = snap.data();
        if (Array.isArray(data?.books)) {
          books.push(...data.books);
        }
      }
    }
    return hasAnyShard ? books : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'system/seniorCatalogue_shards');
    return null;
  }
};

export const claimSeniorCatalogueSyncLease = async (
  holderId: string,
  leaseDurationMs: number = 180000
): Promise<boolean> => {
  const path = 'system/seniorCatalogue_meta';
  try {
    const ref = doc(db, 'system', 'seniorCatalogue_meta');
    const snap = await getDoc(ref);
    const now = Date.now();
    if (snap.exists()) {
      const data = snap.data() as SeniorCatalogueCloudMeta;
      if (data.syncLockUntil && data.syncLockUntil > now && data.syncLockHolder !== holderId) {
        return false;
      }
    }
    await setDoc(
      ref,
      sanitizeForFirestore({
        syncLockUntil: now + leaseDurationMs,
        syncLockHolder: holderId,
        updatedAt: new Date(now).toISOString(),
      }),
      { merge: true }
    );
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return false;
  }
};

export const saveSeniorCatalogueToCloud = async (catalogue: {
  metadata: any;
  books: any[];
  coverageGaps?: any[];
  subjectNotes?: any[];
}): Promise<void> => {
  const path = 'system/seniorCatalogue_meta';
  try {
    const now = Date.now();
    const lastSyncedTimestamp = catalogue.metadata?.lastSyncedTimestamp || now;
    const nextSyncTimestamp =
      catalogue.metadata?.nextSyncTimestamp || now + 30 * 24 * 60 * 60 * 1000;

    const batch = writeBatch(db);

    for (const cls of [9, 10, 11, 12]) {
      const classBooks = (catalogue.books || []).filter((b) => Number(b.class) === cls);
      const shardRef = doc(db, 'system', `seniorCatalogue_c${cls}`);
      batch.set(
        shardRef,
        sanitizeForFirestore({
          classNumber: cls,
          lastSyncedTimestamp,
          books: classBooks,
          updatedAt: new Date(now).toISOString(),
        })
      );
    }

    const metaRef = doc(db, 'system', 'seniorCatalogue_meta');
    batch.set(
      metaRef,
      sanitizeForFirestore({
        lastSyncedAt: catalogue.metadata?.lastSyncedAt || new Date(lastSyncedTimestamp).toISOString(),
        lastSyncedTimestamp,
        nextSyncTimestamp,
        syncLockUntil: 0,
        syncLockHolder: '',
        syncSourceUrl: catalogue.metadata?.syncSourceUrl || 'https://ncert-books.vercel.app',
        includedBookCount: catalogue.books.length,
        chapterSlotCount: catalogue.metadata?.chapterSlotCount || 0,
        metadata: catalogue.metadata,
        coverageGaps: catalogue.coverageGaps || [],
        subjectNotes: catalogue.subjectNotes || [],
        updatedAt: new Date(now).toISOString(),
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
};
