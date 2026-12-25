'use client';

import { useEffect, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { Toaster } from '@/components/ui/Toaster';
import { useAuthStore } from '@/stores/useAuthStore';
import { usePwaStore } from '@/stores/usePwaStore';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';

/**
 * Client-side bootstrap: reads local preferences, restores the session and
 * hydrates the savings store for the signed-in user. Renders nothing visual
 * besides the global toaster.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  useEffect(() => {
    useUIStore.getState().initPreferences();
    useAuthStore.getState().init();
    usePwaStore.getState().init();
  }, []);

  const authStatus = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);

  useEffect(() => {
    if (authStatus === 'authenticated' && user) {
      void useSavingsStore.getState().hydrate(user);
    } else if (authStatus === 'guest') {
      useSavingsStore.getState().reset();
    }
  }, [authStatus, user]);

  // Keep the instant theme/sound preferences aligned with the saved user settings.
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
