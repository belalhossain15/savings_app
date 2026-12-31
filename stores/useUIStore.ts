import { create } from 'zustand';
import { STORAGE_KEYS } from '@/lib/config';
import { applyThemeToDocument, isThemePreference, resolveTheme, type ResolvedTheme } from '@/lib/theme';
import type { ThemePreference } from '@/types/domain';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface UIState {
  /** User preference: light, dark or system. */
  theme: ThemePreference;
  /** Theme currently applied to <html>. */
  resolvedTheme: ResolvedTheme;
  themeReady: boolean;
  soundEnabled: boolean;
  toasts: ToastItem[];

  initPreferences: () => void;
  setTheme: (preference: ThemePreference, options?: { persist?: boolean }) => void;
  cycleTheme: () => void;
  setSoundEnabled: (enabled: boolean, options?: { persist?: boolean }) => void;
  toast: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: number) => void;
}

const TOAST_DURATION_MS = 4200;
const ERROR_TOAST_DURATION_MS = 6500;

let prefsInitialized = false;
let toastSequence = 0;

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyPreference(preference: ThemePreference): ResolvedTheme {
  const resolved = resolveTheme(preference, systemPrefersDark());
  applyThemeToDocument(resolved);
  return resolved;
}

function persistPreference(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage blocked — the preference still applies for this session.
  }
}

export const useUIStore = create<UIState>((set, get) => ({
  theme: 'system',
  resolvedTheme: 'light',
  themeReady: false,
  soundEnabled: false,
  toasts: [],

  initPreferences: () => {
    if (prefsInitialized || typeof window === 'undefined') return;
    prefsInitialized = true;

    let storedTheme: ThemePreference = 'system';
    let storedSound = false;
    try {
      const rawTheme = window.localStorage.getItem(STORAGE_KEYS.theme);
      if (isThemePreference(rawTheme)) storedTheme = rawTheme;
      storedSound = window.localStorage.getItem(STORAGE_KEYS.sound) === '1';
    } catch {
      // ignore unavailable storage
    }

    const resolved = applyPreference(storedTheme);
    set({ theme: storedTheme, resolvedTheme: resolved, themeReady: true, soundEnabled: storedSound });

    // Follow OS theme changes while preference is "system".
    try {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      media.addEventListener('change', () => {
        if (get().theme !== 'system') return;
        set({ resolvedTheme: applyPreference('system') });
      });
    } catch {
      // matchMedia not available
    }

    // Keep theme/sound in sync across tabs.
    window.addEventListener('storage', (event) => {
      if (event.key === STORAGE_KEYS.theme) {
        const pref: ThemePreference = isThemePreference(event.newValue) ? event.newValue : 'system';
        set({ theme: pref, resolvedTheme: applyPreference(pref), themeReady: true });
      } else if (event.key === STORAGE_KEYS.sound) {
        set({ soundEnabled: event.newValue === '1' });
      }
    });
  },

  setTheme: (preference, options) => {
    if (options?.persist !== false) persistPreference(STORAGE_KEYS.theme, preference);
    const resolved = applyPreference(preference);
    set({ theme: preference, resolvedTheme: resolved, themeReady: true });
  },

  cycleTheme: () => {
    const { theme, resolvedTheme, setTheme } = get();
    const next: ThemePreference =
      theme === 'system' ? (resolvedTheme === 'dark' ? 'light' : 'dark') : theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
  },

  setSoundEnabled: (enabled, options) => {
    if (options?.persist !== false) persistPreference(STORAGE_KEYS.sound, enabled ? '1' : '0');
    set({ soundEnabled: enabled });
  },

  toast: (message, tone = 'info') => {
    toastSequence += 1;
    const id = toastSequence;
    set((state) => ({ toasts: [...state.toasts.slice(-2), { id, message, tone }] }));
    window.setTimeout(
      () => {
        get().dismissToast(id);
      },
      tone === 'error' ? ERROR_TOAST_DURATION_MS : TOAST_DURATION_MS,
    );
  },

  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
  },
}));

/** Convenience for non-React code paths. */
export function toast(message: string, tone: ToastTone = 'info'): void {
  useUIStore.getState().toast(message, tone);
}
