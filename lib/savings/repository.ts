import type {
  DailyRoll,
  ExportPayload,
  ImportSummary,
  Profile,
  SavingsSnapshot,
  SavingsTransaction,
  UserSettings,
} from '@/types/domain';

export type SettingsPatch = Partial<
  Pick<
    UserSettings,
    | 'savingsMultiplierMinor'
    | 'theme'
    | 'soundEnabled'
    | 'reminderEnabled'
    | 'reminderTime'
    | 'secondaryReminderEnabled'
    | 'secondaryReminderTime'
    | 'reminderFrequency'
    | 'reminderDays'
  >
>;

export type ProfilePatch = Partial<Pick<Profile, 'displayName' | 'timezone'>>;

/**
 * Data-access boundary used by the savings store.
 *
 * `LocalRepository` (lib/local/local-repository.ts) is the only implementation:
 * everything is stored in this browser's localStorage. Keeping the store behind
 * this interface keeps the rules testable and the screens independent of storage.
 */
export interface SavingsRepository {
  loadSnapshot(): Promise<SavingsSnapshot>;
  /** Roll for "today" in the profile timezone. Idempotent: returns the existing roll if there is one. */
  rollToday(): Promise<DailyRoll>;
  /** Confirm the saving for a roll. Idempotent: returns the existing active transaction if already confirmed. */
  confirmSaving(rollId: string, options?: { amountMinor?: number }): Promise<SavingsTransaction>;
  editTransaction(transactionId: string, amountMinor: number, reason?: string): Promise<SavingsTransaction>;
  deleteTransaction(transactionId: string, reason?: string): Promise<void>;
  updateSettings(patch: SettingsPatch): Promise<UserSettings>;
  updateProfile(patch: ProfilePatch): Promise<Profile>;
  importData(payload: unknown): Promise<ImportSummary>;
  exportData(): Promise<ExportPayload>;
}

export class RepositoryError extends Error {}
