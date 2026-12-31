'use client';

import { useCallback, useRef, useState } from 'react';

/**
 * Tracks a pending async action and blocks duplicate starts synchronously.
 *
 * The ref is set before React re-renders, so two taps/Enter presses arriving in
 * the same frame can never start the same save/delete request twice.
 *
 * Usage:
 *   const [saving, beginSaving, endSaving] = useBusyAction();
 *   if (!beginSaving()) return;
 *   try { ... } finally { endSaving(); }
 */
export function useBusyAction(): [busy: boolean, begin: () => boolean, end: () => void] {
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const begin = useCallback(() => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    return true;
  }, []);

  const end = useCallback(() => {
    inFlight.current = false;
    setBusy(false);
  }, []);

  return [busy, begin, end];
}
