import type {
  AuditLog,
  ChallengeAuditLog,
  ChallengeRound,
  ChallengeSaving,
  DailyRoll,
  ReminderFrequency,
  SavingsSnapshot,
  SavingsTransaction,
} from '@/types/domain';

/** Profile fields shared between devices during a sync. */
export interface SyncSharedProfile {
  displayName: string;
  timezone: string;
  currency: string;
}

/** Settings shared between devices. Theme and sound stay device-local. */
export interface SyncSharedSettings {
  savingsMultiplierMinor: number;
  reminderEnabled: boolean;
  reminderTime: string;
  secondaryReminderEnabled: boolean;
  secondaryReminderTime: string | null;
  reminderFrequency: ReminderFrequency;
  reminderDays: number[];
}

/** Last synced shared values — lets the next sync tell which side actually changed something. */
export interface SyncBase {
  profile: SyncSharedProfile;
  settings: SyncSharedSettings;
}

/** Everything stored on a device (the sync merge operates on this shape). */
export type LocalSyncState = SavingsSnapshot;

/** Wire format exchanged between the phone app and the laptop app. */
export interface SyncPayload {
  schemaVersion: 1;
  app: 'RollSave';
  exportedAt: string;
  profile: SyncSharedProfile & { createdAt: string; updatedAt: string };
  settings: SyncSharedSettings & { updatedAt: string };
  rolls: DailyRoll[];
  transactions: SavingsTransaction[];
  auditLogs: AuditLog[];
  challenges: ChallengeRound[];
  challengeSavings: ChallengeSaving[];
  challengeAuditLogs: ChallengeAuditLog[];
}

export interface SyncSummary {
  rollsAdded: number;
  rollsUpdated: number;
  savingsAdded: number;
  savingsUpdated: number;
  challengeRoundsAdded: number;
  challengeRoundsUpdated: number;
  challengeSavingsAdded: number;
  challengeSavingsUpdated: number;
  /** True when this device's profile or shared settings changed during the merge. */
  sharedUpdated: boolean;
  /** Same-day rolls, duplicate confirmations or challenge clashes resolved deterministically. */
  conflicts: number;
}

export interface SyncMeta {
  deviceId: string;
  /** Address + pairing code saved on the phone after a successful sync. */
  laptop?: { url: string; code: string };
  /** Shared values as of the last successful sync. */
  base?: SyncBase;
  lastSyncedAt?: string;
  lastSummary?: SyncSummary;
  lastPartnerName?: string;
}

export interface SyncRequest {
  apiVersion: 1;
  code: string;
  deviceName: string;
  snapshot: SyncPayload;
}

export interface SyncResponse {
  ok: true;
  apiVersion: 1;
  server: { app: 'RollSave'; version: string; deviceName: string; exportedAt: string };
  snapshot: SyncPayload;
}

/** Sync hub info shown inside the laptop app's Settings → Sync card. */
export interface DesktopSyncInfo {
  isDesktop: true;
  platform: string;
  deviceName: string;
  port: number;
  addresses: string[];
  code: string;
  running: boolean;
  error?: string;
}

/** Bridge exposed by the Electron desktop wrapper (see `desktop/preload.cjs`). */
export interface DesktopBridge {
  isDesktop: true;
  platform: string;
  getSyncInfo: () => Promise<DesktopSyncInfo>;
  rotateSyncCode: () => Promise<DesktopSyncInfo>;
  onSyncRequest: (
    handler: (request: { deviceName: string; snapshot: unknown }) => Promise<SyncPayload>,
  ) => () => void;
}
