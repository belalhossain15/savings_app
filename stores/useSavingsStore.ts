import { create } from 'zustand';
import type { AuthUser } from '@/lib/auth/types';
import { DEMO_MODE } from '@/lib/config';
import { DemoRepository, getDemoRepository } from '@/lib/demo/demo-repository';
import type { ProfilePatch, SavingsRepository, SettingsPatch } from '@/lib/savings/repository';
import type {
  AuditLog,
  DailyRoll,
  ExportPayload,
  ImportSummary,
  Profile,
  SavingsSnapshot,
  SavingsTransaction,
  UserSettings,
} from '@/types/domain';
import { getErrorMessage } from '@/lib/utils';
import { useAuthStore } from './useAuthStore';

type SavingsStatus = 'idle' | 'loading' | 'ready' | 'error';

interface SavingsState {
  status: SavingsStatus;
  error: string | null;
  profile: Profile | null;
  settings: UserSettings | null;
  rolls: DailyRoll[];
  transactions: SavingsTransaction[];
  auditLogs: AuditLog[];

  hydrate: (user: AuthUser) => Promise<void>;
  reset: () => void;
  rollToday: () => Promise<DailyRoll>;
  confirmSaving: (rollId: string, options?: { amountMinor?: number }) => Promise<SavingsTransaction>;
  editTransaction: (transactionId: string, amountMinor: number, reason?: string) => Promise<SavingsTransaction>;
  deleteTransaction: (transactionId: string, reason?: string) => Promise<void>;
  updateSettings: (patch: SettingsPatch) => Promise<UserSettings>;
  updateProfile: (patch: ProfilePatch) => Promise<Profile>;
  importData: (payload: unknown) => Promise<ImportSummary>;
  exportData: () => Promise<ExportPayload>;
  /** Demo preview only: wipe this browser's demo data and reseed sample history. */
  resetDemoData: () => Promise<void>;
  /** Demo preview only: delete demo data for the current user without reseeding. */
  clearDemoData: () => void;
}

/* Module-level sync bookkeeping (not rendered, so kept outside the store). */
let repository: SavingsRepository | null = null;
let activeUser: AuthUser | null = null;
let hydrateToken = 0;
let stateVersion = 0;

function pickSnapshot(snapshot: SavingsSnapshot) {
  return {
    profile: snapshot.profile,
    settings: snapshot.settings,
    rolls: snapshot.rolls,
    transactions: snapshot.transactions,
    auditLogs: snapshot.auditLogs,
  };
}

function resolveRepository(user: AuthUser): SavingsRepository {
  if (DEMO_MODE) return getDemoRepository(user);
  throw new Error('The cloud backend is connected in Phase 3. Set NEXT_PUBLIC_DEMO_MODE=true to preview the interface.');
}

function requireRepository(): SavingsRepository {
  if (!repository) throw new Error('Savings are not loaded yet. Please try again in a moment.');
  return repository;
}

export const useSavingsStore = create<SavingsState>((set, get) => {
  /**
   * After an optimistic update, quietly re-read the repository snapshot so
   * derived server-side records (audit logs, canonical timestamps) are exact.
   * Skipped if a newer mutation happened in the meantime.
   */
  async function revalidate(repo: SavingsRepository, version: number): Promise<void> {
    try {
      const snapshot = await repo.loadSnapshot();
      if (repository !== repo || version !== stateVersion) return;
      set({ ...pickSnapshot(snapshot), status: 'ready', error: null });
    } catch {
      // Keep the optimistic state. The real sync layer will surface issues (Phase 4).
    }
  }

  return {
    status: 'idle',
    error: null,
    profile: null,
    settings: null,
    rolls: [],
    transactions: [],
    auditLogs: [],

    hydrate: async (user) => {
      // Same user already loaded: nothing to do.
      if (activeUser?.id === user.id && repository && get().status === 'ready') return;

      activeUser = user;
      const token = ++hydrateToken;
      set({ status: 'loading', error: null });

      try {
        const repo = resolveRepository(user);
        const snapshot = await repo.loadSnapshot();
        if (token !== hydrateToken) return;
        repository = repo;
        stateVersion += 1;
        set({ ...pickSnapshot(snapshot), status: 'ready', error: null });
      } catch (error) {
        if (token !== hydrateToken) return;
        repository = null;
        set({ status: 'error', error: getErrorMessage(error) });
      }
    },

    reset: () => {
      hydrateToken += 1;
      stateVersion += 1;
      repository = null;
      activeUser = null;
      set({
        status: 'idle',
        error: null,
        profile: null,
        settings: null,
        rolls: [],
        transactions: [],
        auditLogs: [],
      });
    },

    rollToday: async () => {
      const repo = requireRepository();
      const roll = await repo.rollToday();
      stateVersion += 1;
      const version = stateVersion;
      set((state) => {
        const exists = state.rolls.some((item) => item.rollDate === roll.rollDate);
        const rolls = exists
          ? state.rolls.map((item) => (item.rollDate === roll.rollDate ? roll : item))
          : [...state.rolls, roll];
        return { rolls };
      });
      void revalidate(repo, version);
      return roll;
    },

    confirmSaving: async (rollId, options) => {
      const repo = requireRepository();
      const txn = await repo.confirmSaving(rollId, options);
      stateVersion += 1;
      const version = stateVersion;
      set((state) => ({
        rolls: state.rolls.map((roll) => (roll.id === rollId ? { ...roll, status: 'completed' } : roll)),
        transactions: [
          ...state.transactions.filter((item) => !(item.dailyRollId === rollId && item.deletedAt === null)),
          txn,
        ],
      }));
      void revalidate(repo, version);
      return txn;
    },

    editTransaction: async (transactionId, amountMinor, reason) => {
      const repo = requireRepository();
      const txn = await repo.editTransaction(transactionId, amountMinor, reason);
      stateVersion += 1;
      const version = stateVersion;
      set((state) => ({
        transactions: state.transactions.map((item) => (item.id === transactionId ? txn : item)),
      }));
      void revalidate(repo, version);
      return txn;
    },

    deleteTransaction: async (transactionId, reason) => {
      const repo = requireRepository();
      await repo.deleteTransaction(transactionId, reason);
      stateVersion += 1;
      const version = stateVersion;
      const now = new Date().toISOString();
      set((state) => {
        const target = state.transactions.find((item) => item.id === transactionId);
        if (!target) return {};
        return {
          transactions: state.transactions.map((item) =>
            item.id === transactionId ? { ...item, deletedAt: now } : item,
          ),
          rolls: state.rolls.map((roll) =>
            roll.id === target.dailyRollId ? { ...roll, status: 'pending' } : roll,
          ),
        };
      });
      void revalidate(repo, version);
    },

    updateSettings: async (patch) => {
      const repo = requireRepository();
      const settings = await repo.updateSettings(patch);
      stateVersion += 1;
      const version = stateVersion;
      set({ settings });
      void revalidate(repo, version);
      return settings;
    },

    updateProfile: async (patch) => {
      const repo = requireRepository();
      const profile = await repo.updateProfile(patch);
      stateVersion += 1;
      const version = stateVersion;
      set({ profile });
      void revalidate(repo, version);
      return profile;
    },

    importData: async (payload) => {
      const repo = requireRepository();
      const summary = await repo.importData(payload);
      stateVersion += 1;
      const version = stateVersion;
      const snapshot = await repo.loadSnapshot();
      if (repository === repo && version === stateVersion) {
        set({ ...pickSnapshot(snapshot) });
      }
      return summary;
    },

    exportData: async () => {
      const repo = requireRepository();
      return repo.exportData();
    },

    clearDemoData: () => {
      if (repository instanceof DemoRepository) repository.clearAllData();
      hydrateToken += 1;
      stateVersion += 1;
      repository = null;
      activeUser = null;
      set({
        status: 'idle',
        error: null,
        profile: null,
        settings: null,
        rolls: [],
        transactions: [],
        auditLogs: [],
      });
    },

    resetDemoData: async () => {
      const repo = requireRepository();
      if (!(repo instanceof DemoRepository)) return;
      // The cached repository was built with the user as they were at sign-in;
      // refresh it so the fresh seed keeps a display name edited this session.
      const sessionUser = useAuthStore.getState().user;
      if (sessionUser && sessionUser.id === activeUser?.id) {
        repo.updateUser(sessionUser);
        activeUser = sessionUser;
      }
      repo.resetDemoData();
      const user = activeUser;
      if (!user) return;
      const token = ++hydrateToken;
      set({ status: 'loading', error: null });
      try {
        const snapshot = await repo.loadSnapshot();
        if (token !== hydrateToken) return;
        stateVersion += 1;
        set({ ...pickSnapshot(snapshot), status: 'ready', error: null });
      } catch (error) {
        if (token !== hydrateToken) return;
        set({ status: 'error', error: getErrorMessage(error) });
      }
    },
  };
});
