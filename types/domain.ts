/**
 * RollSave domain types (client-side view of the data model).
 * Money is always an integer number of paisa (1 BDT = 100 paisa).
 * Dates that represent a calendar day are `YYYY-MM-DD` strings in the user's timezone.
 */

export type DiceValue = 1 | 2 | 3 | 4 | 5 | 6;
export const DICE_VALUES: readonly DiceValue[] = [1, 2, 3, 4, 5, 6];

export type ThemePreference = 'light' | 'dark' | 'system';
export type ReminderFrequency = 'daily' | 'weekdays' | 'weekends' | 'custom';
export type RollStatus = 'pending' | 'completed';
export type RollSource = 'online' | 'offline_sync' | 'import';
export type TransactionSource = 'online' | 'offline_sync' | 'import';
export type AuditAction = 'created' | 'edited' | 'deleted';
export type SyncState = 'synced' | 'pending' | 'failed';

export interface Profile {
  id: string;
  /** Legacy field kept for backup/type compatibility; always empty in local-only mode. */
  email: string;
  displayName: string;
  currency: string;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserSettings {
  userId: string;
  savingsMultiplierMinor: number;
  theme: ThemePreference;
  soundEnabled: boolean;
  reminderEnabled: boolean;
  /** "HH:MM" 24-hour local time */
  reminderTime: string;
  secondaryReminderEnabled: boolean;
  /** "HH:MM" 24-hour local time, or null */
  secondaryReminderTime: string | null;
  reminderFrequency: ReminderFrequency;
  /** 0 = Sunday … 6 = Saturday (used when frequency is "custom") */
  reminderDays: number[];
  updatedAt: string;
}

export interface DailyRoll {
  id: string;
  userId: string;
  rollDate: string;
  diceResult: DiceValue;
  multiplierMinor: number;
  targetAmountMinor: number;
  status: RollStatus;
  source: RollSource;
  rolledAt: string;
  createdAt: string;
  updatedAt: string;
  /** Persistence marker kept for backup/type compatibility. */
  syncState?: SyncState;
}

export interface SavingsTransaction {
  id: string;
  userId: string;
  dailyRollId: string;
  amountMinor: number;
  savedAt: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  source?: TransactionSource;
  syncState?: SyncState;
}

export interface TransactionSnapshot {
  rollDate: string;
  diceResult: DiceValue;
  targetAmountMinor: number;
  amountMinor: number;
  savedAt: string;
  deletedAt: string | null;
}

export interface AuditLog {
  id: string;
  userId: string;
  transactionId: string;
  action: AuditAction;
  previousValue: TransactionSnapshot | null;
  newValue: TransactionSnapshot | null;
  metadata: {
    reason?: string | null;
    source?: TransactionSource;
    late?: boolean;
  };
  createdAt: string;
}

export interface SavingsSnapshot {
  profile: Profile;
  settings: UserSettings;
  rolls: DailyRoll[];
  transactions: SavingsTransaction[];
  auditLogs: AuditLog[];
}

/* ── Export / import (JSON backup) ─────────────────────────────────────────── */

export interface ExportRoll {
  id: string;
  rollDate: string;
  diceResult: DiceValue;
  multiplierMinor: number;
  targetAmountMinor: number;
  status: RollStatus;
  source: RollSource;
  rolledAt: string;
  createdAt: string;
}

export interface ExportTransaction {
  id: string;
  rollId: string;
  amountMinor: number;
  savedAt: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface ExportPayload {
  schemaVersion: 1;
  app: 'RollSave';
  exportedAt: string;
  profile: {
    displayName: string;
    timezone: string;
    currency: string;
  };
  settings: {
    savingsMultiplierMinor: number;
    theme: ThemePreference;
    reminderEnabled: boolean;
    reminderTime: string;
    secondaryReminderEnabled: boolean;
    secondaryReminderTime: string | null;
    reminderFrequency: ReminderFrequency;
    reminderDays: number[];
  };
  rolls: ExportRoll[];
  transactions: ExportTransaction[];
}

export interface ImportSummary {
  rollsImported: number;
  rollsSkipped: number;
  transactionsImported: number;
  transactionsSkipped: number;
}

/* ── Derived view states ───────────────────────────────────────────────────── */

export type TodayState = 'not_rolled' | 'pending' | 'completed';

export type CalendarDayState =
  | 'completed'
  | 'pending_today'
  | 'pending_past'
  | 'missed'
  | 'not_rolled'
  | 'no_activity'
  | 'future';
