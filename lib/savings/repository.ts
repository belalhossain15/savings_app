import type {
  ChallengeSaving,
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

export interface AddChallengeSavingInput {
  /** Chosen amount number from 1 to 365 (the saved amount is number × ৳1). */
  number: number;
  /** Calendar day (YYYY-MM-DD) the saving counts for: today or a missed past day. */
  savedDate: string;
}

export interface EditChallengeSavingPatch {
  number?: number;
  savedDate?: string;
}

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
  /** Start the challenge (if needed) and mark one number as saved for today or a missed day. */
  addChallengeSaving(input: AddChallengeSavingInput): Promise<ChallengeSaving>;
  /** Correct a challenge saving's chosen number and/or calendar day (audit-logged). */
  editChallengeSaving(
    savingId: string,
    patch: EditChallengeSavingPatch,
    reason?: string,
  ): Promise<ChallengeSaving>;
  /** Withdraw (soft-delete) a challenge saving; the number becomes available to save again (audit-logged). */
  deleteChallengeSaving(savingId: string, reason?: string): Promise<void>;
  updateSettings(patch: SettingsPatch): Promise<UserSettings>;
  updateProfile(patch: ProfilePatch): Promise<Profile>;
  importData(payload: unknown): Promise<ImportSummary>;
  exportData(): Promise<ExportPayload>;
}

export class RepositoryError extends Error {}
