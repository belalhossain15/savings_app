'use client';

import { useEffect } from 'react';

/** Smallest on-screen keyboard height we act on; browser chrome changes are smaller. */
const KEYBOARD_THRESHOLD = 120;

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'date',
  'datetime-local',
  'file',
  'hidden',
  'image',
  'month',
  'radio',
  'range',
  'reset',
  'submit',
  'time',
  'week',
]);

/** Focused controls that can summon the on-screen keyboard. */
export function isTextEntryElement(target: EventTarget | null): target is HTMLElement {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement) return true;
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUT_TYPES.has(target.type);
  return false;
}

/**
 * Keeps CSS informed about the visual viewport and the on-screen keyboard.
 *
 * Two viewport models exist on mobile:
 * - iOS Safari / overlay keyboards shrink the visual viewport but leave the
 *   layout viewport (and 100dvh) alone. We expose the missing height as
 *   `--keyboard-inset` so fixed dialogs and sheets can sit above the keyboard.
 * - Chrome on Android with `interactive-widget=resizes-content` and the Android
 *   WebView wrapper shrink the layout viewport itself. There the inset is 0, so
 *   dialogs rely on the already-resized 100dvh and nothing is added twice.
 */
export function useKeyboardViewport(): void {
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    let baselineHeight = window.innerHeight;
    let frame = 0;
    let settle = 0;
    let orientationTimer = 0;

    const ensureFocusedVisible = (): void => {
      const active = document.activeElement;
      if (!isTextEntryElement(active)) return;
      // Modal handles scrolling inside its own panel.
      if (active.closest('dialog[open]')) return;
      const visibleHeight = viewport?.height ?? window.innerHeight;
      const visibleTop = viewport?.offsetTop ?? 0;
      const rect = active.getBoundingClientRect();
      // Keep the field below the sticky mobile header as well as inside the
      // visible (unobscured) part of the viewport.
      const header = document.querySelector<HTMLElement>('header.sticky');
      const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
      const topLimit =
        headerBottom > visibleTop ? Math.max(visibleTop + 12, headerBottom + 8) : visibleTop + 12;
      const bottomLimit = visibleTop + visibleHeight - 12;
      if (rect.bottom > bottomLimit) {
        window.scrollTo({ top: window.scrollY + rect.bottom - bottomLimit, behavior: 'instant' });
      } else if (rect.top < topLimit) {
        window.scrollTo({ top: window.scrollY + rect.top - topLimit, behavior: 'instant' });
      }
    };

    const update = (): void => {
      const layoutHeight = window.innerHeight;
      // A resizing keyboard can shrink the layout viewport before (or without)
      // visualViewport updating; never report a visible height larger than the
      // layout the page can actually lay out in.
      const visualHeight = Math.min(viewport?.height ?? layoutHeight, layoutHeight);
      const visualTop = viewport?.offsetTop ?? 0;
      const focusedTextEntry = isTextEntryElement(document.activeElement);
      if (!focusedTextEntry) baselineHeight = layoutHeight;

      const overlayInset = Math.max(0, layoutHeight - visualHeight - visualTop);
      const overlayKeyboard = focusedTextEntry && overlayInset > KEYBOARD_THRESHOLD;
      const resizedKeyboard =
        focusedTextEntry && !overlayKeyboard && baselineHeight - layoutHeight > KEYBOARD_THRESHOLD;
      const keyboardOpen = overlayKeyboard || resizedKeyboard;
      const keyboardInset = overlayKeyboard ? Math.round(overlayInset) : 0;

      root.style.setProperty('--keyboard-inset', `${keyboardInset}px`);
      root.style.setProperty('--visual-viewport-height', `${Math.round(visualHeight)}px`);
      root.style.setProperty('--visual-viewport-top', `${Math.round(visualTop)}px`);
      root.dataset.keyboard = keyboardOpen ? 'open' : 'closed';
      root.dataset.editing = focusedTextEntry ? 'true' : 'false';
    };

    const schedule = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        update();
        ensureFocusedVisible();
      });
      window.clearTimeout(settle);
      if (isTextEntryElement(document.activeElement)) {
        // The keyboard animates after the final resize event on iOS.
        settle = window.setTimeout(() => {
          update();
          ensureFocusedVisible();
        }, 320);
      }
    };

    const onOrientationChange = (): void => {
      window.clearTimeout(orientationTimer);
      orientationTimer = window.setTimeout(() => {
        // Portrait and landscape heights differ by hundreds of pixels, which
        // would look like a resizing keyboard. Start from the new orientation's
        // height; overlay keyboards are still detected from the visual viewport.
        baselineHeight = window.innerHeight;
        schedule();
      }, 300);
    };

    update();

    document.addEventListener('focusin', schedule);
    document.addEventListener('focusout', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', onOrientationChange);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.clearTimeout(orientationTimer);
      document.removeEventListener('focusin', schedule);
      document.removeEventListener('focusout', schedule);
      window.visualViewport?.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', onOrientationChange);
      root.style.removeProperty('--keyboard-inset');
      root.style.removeProperty('--visual-viewport-height');
      root.style.removeProperty('--visual-viewport-top');
      delete root.dataset.keyboard;
      delete root.dataset.editing;
    };
  }, []);
}
