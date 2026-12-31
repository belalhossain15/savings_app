import { create } from 'zustand';

/**
 * PWA install + service-worker plumbing.
 *
 * - `canInstall` turns true when the browser fires `beforeinstallprompt`, which
 *   lets us show a real in-app "Install" button instead of a dead link.
 * - `installed` reflects standalone display mode (or a successful install).
 * - In production builds the offline service worker (`/sw.js`) is registered.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

interface PwaState {
  canInstall: boolean;
  installed: boolean;
  init: () => void;
  promptInstall: () => Promise<InstallOutcome>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;
let promptInFlight: Promise<InstallOutcome> | null = null;

export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  const navigatorWithStandalone = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches || navigatorWithStandalone.standalone === true
  );
}

export const usePwaStore = create<PwaState>((set) => ({
  canInstall: false,
  installed: false,

  init: () => {
    if (initialized || typeof window === 'undefined') return;
    initialized = true;

    // The Windows desktop wrapper already runs as a standalone app served from
    // app:// — there is no browser install step and no service worker to register.
    if (window.RollSaveDesktop?.isDesktop) {
      set({ installed: true, canInstall: false });
      return;
    }

    const syncDisplayMode = () => set({ installed: isStandaloneDisplay() });
    syncDisplayMode();

    const displayQuery = window.matchMedia('(display-mode: standalone)');
    displayQuery.addEventListener?.('change', syncDisplayMode);

    window.addEventListener('beforeinstallprompt', (event) => {
      // Keep the browser's own mini-infobar away so the in-app button can offer it.
      event.preventDefault();
      deferredPrompt = event as BeforeInstallPromptEvent;
      set({ canInstall: true });
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      set({ canInstall: false, installed: true });
    });

    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      const register = () => {
        void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
      };
      if (document.readyState === 'complete') register();
      else window.addEventListener('load', register, { once: true });
    }
  },

  promptInstall: async () => {
    // Both the top bar and Settings can offer install; share one in-flight prompt.
    if (promptInFlight) return promptInFlight;
    const prompt = deferredPrompt;
    if (!prompt) return 'unavailable';
    promptInFlight = (async () => {
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        deferredPrompt = null;
        set({ canInstall: false });
        return choice.outcome;
      } catch {
        deferredPrompt = null;
        set({ canInstall: false });
        return 'unavailable';
      } finally {
        promptInFlight = null;
      }
    })();
    return promptInFlight;
  },
}));
