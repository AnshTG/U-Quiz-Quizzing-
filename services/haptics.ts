export type HapticPattern =
  | 'tap'
  | 'selection'
  | 'navigate'
  | 'success'
  | 'warning'
  | 'error';

const HAPTICS_PREF_KEY = 'uquiz_haptics_enabled';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 10,
  selection: 14,
  navigate: 12,
  success: [18, 45, 24],
  warning: [22, 35, 22],
  error: [36, 45, 52],
};

let lastHapticTimestamp = 0;

export function isHapticsSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  );
}

export function isHapticsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const stored = localStorage.getItem(HAPTICS_PREF_KEY);
    if (stored === 'false') return false;
  } catch {
    // ignore storage access issues
  }
  return true;
}

export function setHapticsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(HAPTICS_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

export function triggerHaptic(pattern: HapticPattern = 'tap'): void {
  if (typeof window === 'undefined' || !isHapticsEnabled() || !isHapticsSupported()) {
    return;
  }

  // Throttle rapid duplicate taps within 24ms to avoid buzzing twice on nested listeners
  const now = Date.now();
  if (pattern === 'tap' && now - lastHapticTimestamp < 24) {
    return;
  }
  lastHapticTimestamp = now;

  try {
    navigator.vibrate(PATTERNS[pattern]);
  } catch {
    // Silently ignore if blocked by browser autoplay/gesture policies
  }
}
