import { create } from 'zustand';
import {
  DEMO_ACCOUNT,
  clearDemoSession,
  demoSignIn,
  demoSignUp,
  readDemoSession,
} from '@/lib/auth/demo-auth';
import type { AuthUser } from '@/lib/auth/types';
import { DEMO_MODE, STORAGE_KEYS } from '@/lib/config';
import { sleep } from '@/lib/utils';

export const BACKEND_PENDING_MESSAGE =
  'Cloud authentication is connected in Phase 3. For now, enable the preview with NEXT_PUBLIC_DEMO_MODE=true in .env.local.';

interface AuthState {
  status: 'loading' | 'guest' | 'authenticated';
  user: AuthUser | null;
  demoMode: boolean;
  init: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signInDemo: () => Promise<void>;
  signOut: () => void;
  /** Keep the session user's display name in sync after a profile update. */
  setDisplayName: (displayName: string) => void;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
}

let initialized = false;

export const useAuthStore = create<AuthState>((set) => ({
  status: 'loading',
  user: null,
  demoMode: DEMO_MODE,

  init: () => {
    if (initialized) return;
    initialized = true;
    if (!DEMO_MODE) {
      set({ status: 'guest', user: null });
      return;
    }
    const user = readDemoSession();
    set(user ? { status: 'authenticated', user } : { status: 'guest', user: null });
  },

  signIn: async (email, password) => {
    if (!DEMO_MODE) throw new Error(BACKEND_PENDING_MESSAGE);
    const user = await demoSignIn(email, password);
    set({ status: 'authenticated', user });
  },

  signUp: async (name, email, password) => {
    if (!DEMO_MODE) throw new Error(BACKEND_PENDING_MESSAGE);
    const user = await demoSignUp(name, email, password);
    set({ status: 'authenticated', user });
  },

  signInDemo: async () => {
    if (!DEMO_MODE) throw new Error(BACKEND_PENDING_MESSAGE);
    const user = await demoSignIn(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password);
    set({ status: 'authenticated', user });
  },

  signOut: () => {
    clearDemoSession();
    set({ status: 'guest', user: null });
  },

  setDisplayName: (displayName) => {
    set((state) => {
      if (!state.user) return {};
      const user: AuthUser = { ...state.user, displayName };
      try {
        window.localStorage.setItem(STORAGE_KEYS.demoSession, JSON.stringify(user));
      } catch {
        // Storage blocked: the in-memory session still updates.
      }
      return { user };
    });
  },

  sendPasswordReset: async (email) => {
    if (!DEMO_MODE) throw new Error(BACKEND_PENDING_MESSAGE);
    void email;
    // Preview only: nothing is sent. Supabase Auth sends real reset emails in Phase 3.
    await sleep(500);
  },

  updatePassword: async (password) => {
    if (!DEMO_MODE) throw new Error(BACKEND_PENDING_MESSAGE);
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');
    await sleep(450);
  },
}));
