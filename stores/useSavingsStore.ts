import { create } from 'zustand';
import { getLocalRepository } from '@/lib/local/local-repository';
import { clearSyncHistory } from '@/lib/sync/meta';
import type {
  AddChallengeSavingInput,
  EditChallengeSavingPatch,
  ProfilePatch,
  SavingsRepository,
  SettingsPatch,
} from '@/lib/savings/repository';
import type {
  AuditLog,
  ChallengeAuditLog,
  ChallengeRound,
  ChallengeSaving,
  DailyRoll,
  ExportPayload,
  ImportSummary,
  Profile,
  SavingsSnapshot,
  SavingsTransaction,
  UserSettings,
} from '@/types/domain';
import { getErrorMessage } from '@/lib/utils';

type SavingsStatus = 'idle' | 'loading' | 'ready' | 'error';

interface SavingsState {
  status: SavingsStatus;
  error: string | null;
  profile: Profile | null;
  settings: UserSettings | null;
  rolls: DailyRoll[];
  transactions: SavingsTransaction[];
  auditLogs: AuditLog[];
  challenges: ChallengeRound[];
  challengeSavings: ChallengeSaving[];
  challengeAuditLogs: ChallengeAuditLog[];

  /** Load everything stored in this browser. Safe to call repeatedly. */
  hydrate: () => Promise<void>;
  rollToday: () => Promise<DailyRoll>;
  confirmSaving: (rollId: string, options?: { amountMinor?: number }) => Promise<SavingsTransaction>;
  editTransaction: (transactionId: string, amountMinor: number, reason?: string) => Promise<SavingsTransaction>;
  deleteTransaction: (transactionId: string, reason?: string) => Promise<void>;
  addChallengeSaving: (input: AddChallengeSavingInput) => Promise<ChallengeSaving>;
  editChallengeSaving: (
    savingId: string,
    patch: EditChallengeSavingPatch,
    reason?: string,
  ) => Promise<ChallengeSaving>;
  deleteChallengeSaving: (savingId: string, reason?: string) => Promise<void>;
  updateSettings: (patch: SettingsPatch) => Promise<UserSettings>;
  updateProfile: (patch: ProfilePatch) => Promise<Profile>;
  importData: (payload: unknown) => Promise<ImportSummary>;
  exportData: () => Promise<ExportPayload>;
  /** Wipe every record on this device and start again with a fresh, empty profile. */
  resetAllData: () => Promise<void>;
  /** Re-read the repository after a sync merge replaced the records. */
  refresh: () => Promise<void>;
}

/* Module-level sync bookkeeping (not rendered, so kept outside the store). */
let repository: SavingsRepository | null = null;
let hydrateToken = 0;
let stateVersion = 0;

function pickSnapshot(snapshot: SavingsSnapshot) {
  return {
    profile: snapshot.profile,
    settings: snapshot.settings,
    rolls: snapshot.rolls,
    transactions: snapshot.transactions,
    auditLogs: snapshot.auditLogs,
    challenges: snapshot.challenges,
    challengeSavings: snapshot.challengeSavings,
    challengeAuditLogs: snapshot.challengeAuditLogs,
  };
}

function requireRepository(): SavingsRepository {
  if (!repository) throw new Error('Savings are not loaded yet. Please try again in a moment.');
  return repository;
}

export const useSavingsStore = create<SavingsState>((set, get) => {
  /**
   * After an optimistic update, quietly re-read the repository snapshot so
   * canonical timestamps and derived records (audit logs) are exact. Skipped
   * if a newer mutation happened in the meantime.
   */
  async function revalidate(repo: SavingsRepository, version: number): Promise<void> {
    try {
      const snapshot = await repo.loadSnapshot();
      if (repository !== repo || version !== stateVersion) return;
      set({ ...pickSnapshot(snapshot), status: 'ready', error: null });
    } catch {
      // Keep the optimistic state; the next mutation or reload will surface storage issues.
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
    challenges: [],
    challengeSavings: [],
    challengeAuditLogs: [],

    hydrate: async () => {
      if (repository && get().status === 'ready') return;

      const token = ++hydrateToken;
      set({ status: 'loading', error: null });

      try {
        const repo = getLocalRepository();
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

    addChallengeSaving: async (input) => {
      const repo = requireRepository();
      const saving = await repo.addChallengeSaving(input);
      await get().refresh();
      return saving;
    },

    editChallengeSaving: async (savingId, patch, reason) => {
      const repo = requireRepository();
      const saving = await repo.editChallengeSaving(savingId, patch, reason);
      await get().refresh();
      return saving;
    },

    deleteChallengeSaving: async (savingId, reason) => {
      const repo = requireRepository();
      await repo.deleteChallengeSaving(savingId, reason);
      await get().refresh();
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

    resetAllData: async () => {
      const repo = getLocalRepository();
      repo.resetAllData();
      clearSyncHistory();
      stateVersion += 1;
      repository = repo;
      const snapshot = await repo.loadSnapshot();
      set({ ...pickSnapshot(snapshot), status: 'ready', error: null });
    },

    refresh: async () => {
      const repo = repository ?? getLocalRepository();
      repository = repo;
      const snapshot = await repo.loadSnapshot();
      stateVersion += 1;
      set({ ...pickSnapshot(snapshot), status: 'ready', error: null });
    },
  };
});
