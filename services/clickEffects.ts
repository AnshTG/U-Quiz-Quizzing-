/**
 * Global Click Feedback & Micro-Transitions Engine
 * Adds smooth tactile click animations, haptic feedback, and radial ripples on interactive clicks.
 */
import { triggerHaptic } from './haptics';

let isInitialized = false;
let isGloballyEnabled = true;

export function setClickAnimationsEnabled(enabled: boolean) {
  isGloballyEnabled = enabled;
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('animations-disabled', !enabled);
  }
}

export function initGlobalClickEffects() {
  if (isInitialized || typeof window === 'undefined') return;
  isInitialized = true;

  const handleClick = (e: MouseEvent | TouchEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    // Identify clickable target or closest interactive parent
    const clickable = target.closest<HTMLElement>(
      'button, a, [role="button"], .cursor-pointer, input[type="button"], input[type="submit"], input[type="checkbox"], input[type="radio"], select, summary'
    );
    if (!clickable) return;

    const isDisabled =
      (clickable as HTMLButtonElement).disabled ||
      clickable.getAttribute('aria-disabled') === 'true';

    // Trigger subtle tactile haptic pulse unless disabled or handled via custom haptic
    if (!isDisabled && clickable.dataset.haptic !== 'custom') {
      triggerHaptic('tap');
    }

    if (!isGloballyEnabled) return;

    // Respect reduced motion preference
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    // Determine click position
    let clientX = 0;
    let clientY = 0;

    if ('touches' in e && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else if ('clientX' in e) {
      clientX = (e as MouseEvent).clientX;
      clientY = (e as MouseEvent).clientY;
    }

    // Fallback if client coords are 0 (e.g. keyboard triggers)
    const rect = clickable.getBoundingClientRect();
    if (clientX === 0 && clientY === 0) {
      clientX = rect.left + rect.width / 2;
      clientY = rect.top + rect.height / 2;
    }

    // Create ripple circle
    const ripple = document.createElement('span');
    ripple.className = 'click-ripple-effect';

    const size = Math.max(rect.width, rect.height, 48);
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${clientX - size / 2}px`;
    ripple.style.top = `${clientY - size / 2}px`;
    ripple.style.position = 'fixed';
    ripple.style.pointerEvents = 'none';

    document.body.appendChild(ripple);

    // Clean up after animation finishes
    setTimeout(() => {
      ripple.remove();
    }, 550);
  };

  window.addEventListener('click', handleClick, { passive: true, capture: true });
}
