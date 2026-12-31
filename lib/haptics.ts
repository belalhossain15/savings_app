/**
 * Optional, best-effort haptics for devices that expose the Vibration API
 * (Android Chromium, installed PWA on supported phones).
 *
 * It is a silent no-op on iOS Safari, desktop browsers, and when the user asks
 * for reduced motion. Vibration is never required for feedback: every action
 * also has a visual and screen-reader response.
 */

export type HapticKind = 'tap' | 'select' | 'success' | 'error';

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 8,
  select: 6,
  success: [10, 40, 16],
  error: [24, 40, 24],
};

let reducedMotionQuery: MediaQueryList | null = null;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    reducedMotionQuery ??= window.matchMedia('(prefers-reduced-motion: reduce)');
    return reducedMotionQuery.matches;
  } catch {
    return false;
  }
}

export function canHaptic(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function' &&
    !prefersReducedMotion()
  );
}

/** Trigger a short vibration when supported. Never throws and never blocks. */
export function haptic(kind: HapticKind = 'tap'): void {
  if (!canHaptic()) return;
  try {
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    // Some browsers expose vibrate but reject without a user gesture. Ignore.
  }
}
