'use client';

import { useEffect, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { Toaster } from '@/components/ui/Toaster';
import { usePwaStore } from '@/stores/usePwaStore';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';

/**
 * Client-side bootstrap: reads local preferences, loads the savings stored in
 * this browser and registers the service worker. Renders nothing visual
 * besides the global toaster.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  useEffect(() => {
    useUIStore.getState().initPreferences();
    usePwaStore.getState().init();
    void useSavingsStore.getState().hydrate();
  }, []);

  // Keep the instant theme/sound preferences aligned with the saved settings.
  const savingsStatus = useSavingsStore((state) => state.status);
  const settings = useSavingsStore((state) => state.settings);
  useEffect(() => {
    if (savingsStatus !== 'ready' || !settings) return;
    const ui = useUIStore.getState();
    if (ui.theme !== settings.theme) ui.setTheme(settings.theme);
    if (ui.soundEnabled !== settings.soundEnabled) ui.setSoundEnabled(settings.soundEnabled);
  }, [savingsStatus, settings]);

  return (
    <MotionConfig reducedMotion="user">
      {children}
      <Toaster />
    </MotionConfig>
  );
}
