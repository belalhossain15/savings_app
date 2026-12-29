/**
 * Local-only savings repository.
 *
 * RollSave has no accounts and no server: this repository implements the
 * `SavingsRepository` contract on top of `localStorage`, so every roll,
 * confirmed saving, setting and audit entry stays in this browser on this
 * device. Core rules are enforced here exactly as before:
 *
 *  - one roll per calendar day in the profile timezone (idempotent `rollToday`)
 *  - a roll is born pending; only an explicit confirmation creates a saving
 *  - pending rolls never count toward totals or streaks (see engine selectors)
 *  - corrections happen only through edit/delete, each appending an audit entry
 *  - the multiplier is snapshotted on each roll, so later changes are not retroactive
 *  - imports are validated first and merged as skip-existing (never overwrite)
 */

import {
  CHALLENGE_365_MAX_NUMBER,
  CURRENCY_CODE,
  DEFAULT_MULTIPLIER_MINOR,
  DEFAULT_REMINDER_TIME,
  DEFAULT_TIMEZONE,
  MAX_TXN_MINOR,
  MIN_TXN_MINOR,
  STORAGE_KEYS,
} from '@/lib/config';
import {
  activeChallengeRound,
  challengeAmountMinor,
  isChallengeRoundEditable,
} from '@/lib/challenge/engine';
import { buildExportPayload, mergeImport, parseImportText } from '@/lib/data/import-json';
import { profilePatchSchema, settingsPatchSchema } from '@/lib/data/schemas';
import { isValidDateKey, nowIso, todayInTimeZone } from '@/lib/savings/dates';
import { computeTargetMinor, rollDiceValue } from '@/lib/savings/dice';
import {
  RepositoryError,
  type AddChallengeSavingInput,
  type EditChallengeSavingPatch,
  type ProfilePatch,
  type SavingsRepository,
  type SettingsPatch,
} from '@/lib/savings/repository';
import { challengeSavingSnapshot, nextAuditLogId, transactionSnapshot } from '@/lib/savings/snapshot';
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

/** The single local profile id used for every record created on this device. */
export const LOCAL_USER_ID = 'local-user';

/** Bump when the persisted shape changes; unknown versions start fresh (old data is kept under a backup key). */
const STORAGE_VERSION = 1;

interface StoredData {
  version: number;
  profile: Profile;
  settings: UserSettings;
  rolls: DailyRoll[];
  transactions: SavingsTransaction[];
  auditLogs: AuditLog[];
  challenges: ChallengeRound[];
  challengeSavings: ChallengeSaving[];
  challengeAuditLogs: ChallengeAuditLog[];
}

type LocalData = Omit<StoredData, 'version'>;

function clone<T>(value: T): T {
  return structuredClone(value);
}

function assertAmount(amountMinor: number): void {
  if (!Number.isInteger(amountMinor) || amountMinor < MIN_TXN_MINOR || amountMinor > MAX_TXN_MINOR) {
    throw new RepositoryError('Enter an amount between ৳1 and ৳1,000,000.');
  }
}

function cleanReason(reason: string | undefined): string | null {
  const trimmed = (reason ?? '').trim();
  return trimmed ? trimmed.slice(0, 200) : null;
}

function getStorage(): Storage {
  try {
    if (typeof window === 'undefined' || !window.localStorage) throw new Error('no storage');
    return window.localStorage;
  } catch {
    throw new RepositoryError(
      'RollSave can’t reach local storage in this browser. Turn off private mode or allow site data, then try again.',
    );
  }
}

/** A brand-new, honest starting point: no sample history, today is ready to roll. */
function createEmptyData(): LocalData {
  const now = nowIso();
  const profile: Profile = {
    id: LOCAL_USER_ID,
    email: '',
    displayName: 'Saver',
    currency: CURRENCY_CODE,
    timezone: DEFAULT_TIMEZONE,
    createdAt: now,
    updatedAt: now,
  };
  const settings: UserSettings = {
    userId: LOCAL_USER_ID,
    savingsMultiplierMinor: DEFAULT_MULTIPLIER_MINOR,
    theme: 'system',
    soundEnabled: false,
    reminderEnabled: false,
    reminderTime: DEFAULT_REMINDER_TIME,
    secondaryReminderEnabled: false,
    secondaryReminderTime: null,
    reminderFrequency: 'daily',
    reminderDays: [0, 1, 2, 3, 4, 5, 6],
    updatedAt: now,
  };
  return {
    profile,
    settings,
    rolls: [],
    transactions: [],
    auditLogs: [],
    challenges: [],
    challengeSavings: [],
    challengeAuditLogs: [],
  };
}

function assertChallengeNumber(number: number): void {
  if (!Number.isInteger(number) || number < 1 || number > CHALLENGE_365_MAX_NUMBER) {
    throw new RepositoryError(`Choose an amount between ৳1 and ৳${CHALLENGE_365_MAX_NUMBER}.`);
  }
}

function isStoredData(value: unknown): value is StoredData {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<StoredData>;
  return (
    data.version === STORAGE_VERSION &&
    Boolean(data.profile) &&
    typeof data.profile === 'object' &&
    Boolean(data.settings) &&
    typeof data.settings === 'object' &&
    Array.isArray(data.rolls) &&
    Array.isArray(data.transactions) &&
    Array.isArray(data.auditLogs)
  );
}

export class LocalRepository implements SavingsRepository {
  private state: LocalData | null = null;

  /* ── persistence ─────────────────────────────────────────────────────────── */

  private storageKey(): string {
    return STORAGE_KEYS.localData;
  }

  private load(): LocalData {
    if (this.state) return this.state;
    const storage = getStorage();
    let raw: string | null = null;
    try {
      raw = storage.getItem(this.storageKey());
    } catch {
      throw new RepositoryError(
        'RollSave can’t read local storage in this browser. Turn off private mode or allow site data, then try again.',
      );
    }

    if (raw) {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (isStoredData(parsed)) {
          const { version: _version, ...data } = parsed;
          // Older v1.1 data does not have the 365-Day Challenge arrays yet.
          const normalized: LocalData = {
            profile: { ...data.profile, id: LOCAL_USER_ID, email: '' },
            settings: { ...data.settings, userId: LOCAL_USER_ID },
            rolls: data.rolls,
            transactions: data.transactions,
            auditLogs: data.auditLogs,
            challenges: Array.isArray(data.challenges) ? data.challenges : [],
            challengeSavings: Array.isArray(data.challengeSavings) ? data.challengeSavings : [],
            challengeAuditLogs: Array.isArray(data.challengeAuditLogs) ? data.challengeAuditLogs : [],
          };
          this.state = normalized;
          return this.state;
        }
      } catch {
        // Unreadable JSON: fall through and keep a copy before starting fresh.
      }
      // Never silently discard something we could not read.
      try {
        storage.setItem(`${this.storageKey()}.unreadable`, raw);
      } catch {
        // Best effort only.
      }
    }

    const seed = createEmptyData();
    this.state = seed;
    this.persist();
    return seed;
  }

  private persist(): void {
    if (typeof window === 'undefined' || !this.state) return;
    const storage = getStorage();
    try {
      const stored: StoredData = { version: STORAGE_VERSION, ...this.state };
      storage.setItem(this.storageKey(), JSON.stringify(stored));
    } catch {
      throw new RepositoryError(
        'RollSave couldn’t save to this browser (storage may be full or blocked). Your last change was not kept.',
      );
    }
  }

  private snapshot(): SavingsSnapshot {
    const s = this.load();
    return clone({
      profile: s.profile,
      settings: s.settings,
      rolls: s.rolls,
      transactions: s.transactions,
      auditLogs: s.auditLogs,
      challenges: s.challenges,
      challengeSavings: s.challengeSavings,
      challengeAuditLogs: s.challengeAuditLogs,
    });
  }

  /* ── SavingsRepository ───────────────────────────────────────────────────── */

  async loadSnapshot(): Promise<SavingsSnapshot> {
    return this.snapshot();
  }

  async rollToday(): Promise<DailyRoll> {
    const s = this.load();
    const today = todayInTimeZone(s.profile.timezone);

    const existing = s.rolls.find((roll) => roll.rollDate === today);
    if (existing) return clone(existing);

    const diceResult = rollDiceValue();
    const multiplierMinor = s.settings.savingsMultiplierMinor;
    const now = nowIso();
    const roll: DailyRoll = {
      id: crypto.randomUUID(),
      userId: s.profile.id,
      rollDate: today,
      diceResult,
      multiplierMinor,
      targetAmountMinor: computeTargetMinor(diceResult, multiplierMinor),
      status: 'pending',
      source: 'online',
      rolledAt: now,
      createdAt: now,
      updatedAt: now,
      syncState: 'synced',
    };
    s.rolls.push(roll);
    try {
      this.persist();
    } catch (error) {
      // Keep memory and disk in step: an unsaved roll must not appear to exist.
      s.rolls.pop();
      throw error;
    }
    return clone(roll);
  }

  async confirmSaving(rollId: string, options?: { amountMinor?: number }): Promise<SavingsTransaction> {
    const s = this.load();
    const roll = s.rolls.find((r) => r.id === rollId);
    if (!roll) throw new RepositoryError('That roll could not be found. Roll the dice again.');

    const existing = s.transactions.find((txn) => txn.dailyRollId === roll.id && txn.deletedAt === null);
    if (existing) return clone(existing);

    const amountMinor = options?.amountMinor ?? roll.targetAmountMinor;
    assertAmount(amountMinor);

    const now = nowIso();
    const today = todayInTimeZone(s.profile.timezone);
    const txn: SavingsTransaction = {
      id: crypto.randomUUID(),
      userId: s.profile.id,
      dailyRollId: roll.id,
      amountMinor,
      savedAt: now,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      source: 'online',
      syncState: 'synced',
    };
    const log: AuditLog = {
      id: nextAuditLogId(s.auditLogs),
      userId: s.profile.id,
      transactionId: txn.id,
      action: 'created',
      previousValue: null,
      newValue: transactionSnapshot(roll, txn),
      metadata: { source: 'online', late: roll.rollDate < today },
      createdAt: now,
    };

    const previousStatus = roll.status;
    const previousUpdatedAt = roll.updatedAt;
    s.transactions.push(txn);
    roll.status = 'completed';
    roll.updatedAt = now;
    s.auditLogs.push(log);
    try {
      this.persist();
    } catch (error) {
      s.auditLogs.pop();
      s.transactions.pop();
      roll.status = previousStatus;
      roll.updatedAt = previousUpdatedAt;
      throw error;
    }
    return clone(txn);
  }

  async editTransaction(transactionId: string, amountMinor: number, reason?: string): Promise<SavingsTransaction> {
    const s = this.load();
    const txn = s.transactions.find((t) => t.id === transactionId);
    if (!txn) throw new RepositoryError('That saving could not be found.');
    if (txn.deletedAt !== null) throw new RepositoryError('Deleted savings cannot be edited.');
    assertAmount(amountMinor);
    if (txn.amountMinor === amountMinor) return clone(txn);

    const roll = s.rolls.find((r) => r.id === txn.dailyRollId);
    if (!roll) throw new RepositoryError('The roll for this saving could not be found.');

    const previous = transactionSnapshot(roll, txn);
    const now = nowIso();
    const log: AuditLog = {
      id: nextAuditLogId(s.auditLogs),
      transactionId: txn.id,
      userId: s.profile.id,
      action: 'edited',
      previousValue: previous,
      newValue: transactionSnapshot(roll, { ...txn, amountMinor, updatedAt: now }),
      metadata: { reason: cleanReason(reason), source: 'online' },
      createdAt: now,
    };

    const previousAmount = txn.amountMinor;
    const previousTxnUpdatedAt = txn.updatedAt;
    const previousRollUpdatedAt = roll.updatedAt;
    txn.amountMinor = amountMinor;
    txn.updatedAt = now;
    roll.updatedAt = now;
    s.auditLogs.push(log);
    try {
      this.persist();
    } catch (error) {
      s.auditLogs.pop();
      txn.amountMinor = previousAmount;
      txn.updatedAt = previousTxnUpdatedAt;
      roll.updatedAt = previousRollUpdatedAt;
      throw error;
    }
    return clone(txn);
  }

  async deleteTransaction(transactionId: string, reason?: string): Promise<void> {
    const s = this.load();
    const txn = s.transactions.find((t) => t.id === transactionId);
    if (!txn) throw new RepositoryError('That saving could not be found.');
    if (txn.deletedAt !== null) return;

    const roll = s.rolls.find((r) => r.id === txn.dailyRollId);
    if (!roll) throw new RepositoryError('The roll for this saving could not be found.');

    const previous = transactionSnapshot(roll, txn);
    const now = nowIso();
    const log: AuditLog = {
      id: nextAuditLogId(s.auditLogs),
      transactionId: txn.id,
      userId: s.profile.id,
      action: 'deleted',
      previousValue: previous,
      newValue: transactionSnapshot(roll, { ...txn, deletedAt: now, updatedAt: now }),
      metadata: { reason: cleanReason(reason), source: 'online' },
      createdAt: now,
    };

    const previousDeletedAt = txn.deletedAt;
    const previousTxnUpdatedAt = txn.updatedAt;
    const previousRollStatus = roll.status;
    const previousRollUpdatedAt = roll.updatedAt;
    txn.deletedAt = now;
    txn.updatedAt = now;
    roll.status = 'pending';
    roll.updatedAt = now;
    s.auditLogs.push(log);
    try {
      this.persist();
    } catch (error) {
      s.auditLogs.pop();
      txn.deletedAt = previousDeletedAt;
      txn.updatedAt = previousTxnUpdatedAt;
      roll.status = previousRollStatus;
      roll.updatedAt = previousRollUpdatedAt;
      throw error;
    }
  }

  /* ── 365-Day Challenge (separate tracker) ───────────────────────────────── */

  async addChallengeSaving(input: AddChallengeSavingInput): Promise<ChallengeSaving> {
    const s = this.load();
    const now = nowIso();
    const today = todayInTimeZone(s.profile.timezone);
    assertChallengeNumber(input.number);
    if (!isValidDateKey(input.savedDate)) {
      throw new RepositoryError('Choose a valid saving date.');
    }
    if (input.savedDate > today) {
      throw new RepositoryError('You cannot save for a future day.');
    }

    const draft = clone(s);
    let round = activeChallengeRound(draft.challenges);
    if (!round) {
      if (input.savedDate !== today) {
        throw new RepositoryError('Start a new challenge with today’s saving.');
      }
      round = {
        id: crypto.randomUUID(),
        userId: draft.profile.id,
        startDate: today,
        status: 'active',
        startedAt: now,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      draft.challenges.push(round);
    } else if (input.savedDate < round.startDate) {
      throw new RepositoryError('That day is before this challenge started.');
    }

    const roundRef = round;
    const activeEntries = draft.challengeSavings.filter(
      (entry) => entry.challengeId === roundRef.id && entry.deletedAt === null,
    );
    if (activeEntries.length >= CHALLENGE_365_MAX_NUMBER) {
      throw new RepositoryError('This challenge is already complete. Start a new challenge to keep going.');
    }
    if (activeEntries.some((entry) => entry.number === input.number)) {
      throw new RepositoryError(`৳${input.number} has already been saved in this challenge.`);
    }
    if (activeEntries.some((entry) => entry.savedDate === input.savedDate)) {
      throw new RepositoryError('You already have a saving for that day. One saving per calendar day.');
    }

    const saving: ChallengeSaving = {
      id: crypto.randomUUID(),
      userId: draft.profile.id,
      challengeId: roundRef.id,
      number: input.number,
      amountMinor: challengeAmountMinor(input.number),
      savedDate: input.savedDate,
      savedAt: now,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      source: 'online',
      syncState: 'synced',
    };
    const log: ChallengeAuditLog = {
      id: nextAuditLogId(draft.challengeAuditLogs),
      userId: draft.profile.id,
      challengeId: roundRef.id,
      savingId: saving.id,
      action: 'created',
      previousValue: null,
      newValue: challengeSavingSnapshot(saving),
      metadata: { source: 'online', late: input.savedDate < today },
      createdAt: now,
    };

    draft.challengeSavings.push(saving);
    draft.challengeAuditLogs.push(log);
    roundRef.updatedAt = now;
    if (activeEntries.length + 1 >= CHALLENGE_365_MAX_NUMBER) {
      roundRef.status = 'completed';
      roundRef.completedAt = now;
    }

    this.state = draft;
    try {
      this.persist();
    } catch (error) {
      this.state = s;
      throw error;
    }
    return clone(saving);
  }

  async editChallengeSaving(
    savingId: string,
    patch: EditChallengeSavingPatch,
    reason?: string,
  ): Promise<ChallengeSaving> {
    const s = this.load();
    const draft = clone(s);
    const saving = draft.challengeSavings.find((entry) => entry.id === savingId);
    if (!saving) throw new RepositoryError('That challenge saving could not be found.');
    if (saving.deletedAt !== null) throw new RepositoryError('Deleted challenge savings cannot be edited.');
    const round = draft.challenges.find((item) => item.id === saving.challengeId);
    if (!round) throw new RepositoryError('The challenge for this saving could not be found.');
    if (!isChallengeRoundEditable(draft.challenges, round.id)) {
      throw new RepositoryError('Only the current challenge can be corrected.');
    }

    const nextNumber = patch.number ?? saving.number;
    const nextDate = patch.savedDate ?? saving.savedDate;
    const today = todayInTimeZone(draft.profile.timezone);
    assertChallengeNumber(nextNumber);
    if (!isValidDateKey(nextDate)) throw new RepositoryError('Choose a valid saving date.');
    if (nextDate > today) throw new RepositoryError('You cannot save for a future day.');
    if (nextDate < round.startDate) {
      throw new RepositoryError('That day is before this challenge started.');
    }
    if (nextNumber === saving.number && nextDate === saving.savedDate) return clone(saving);

    const others = draft.challengeSavings.filter(
      (entry) =>
        entry.challengeId === round.id && entry.deletedAt === null && entry.id !== saving.id,
    );
    if (nextNumber !== saving.number && others.some((entry) => entry.number === nextNumber)) {
      throw new RepositoryError(`৳${nextNumber} is already saved in this challenge.`);
    }
    if (nextDate !== saving.savedDate && others.some((entry) => entry.savedDate === nextDate)) {
      throw new RepositoryError('There is already a saving for that day. One saving per calendar day.');
    }

    const now = nowIso();
    const previous = challengeSavingSnapshot(saving);
    saving.number = nextNumber;
    saving.amountMinor = challengeAmountMinor(nextNumber);
    saving.savedDate = nextDate;
    saving.updatedAt = now;
    round.updatedAt = now;
    draft.challengeAuditLogs.push({
      id: nextAuditLogId(draft.challengeAuditLogs),
      userId: draft.profile.id,
      challengeId: round.id,
      savingId: saving.id,
      action: 'edited',
      previousValue: previous,
      newValue: challengeSavingSnapshot(saving),
      metadata: { reason: cleanReason(reason), source: 'online', late: nextDate < today },
      createdAt: now,
    });

    this.state = draft;
    try {
      this.persist();
    } catch (error) {
      this.state = s;
      throw error;
    }
    return clone(saving);
  }

  async deleteChallengeSaving(savingId: string, reason?: string): Promise<void> {
    const s = this.load();
    const draft = clone(s);
    const saving = draft.challengeSavings.find((entry) => entry.id === savingId);
    if (!saving) throw new RepositoryError('That challenge saving could not be found.');
    if (saving.deletedAt !== null) return;
    const round = draft.challenges.find((item) => item.id === saving.challengeId);
    if (!round) throw new RepositoryError('The challenge for this saving could not be found.');
    if (!isChallengeRoundEditable(draft.challenges, round.id)) {
      throw new RepositoryError('Only the current challenge can be corrected.');
    }

    const now = nowIso();
    const previous = challengeSavingSnapshot(saving);
    const today = todayInTimeZone(draft.profile.timezone);
    saving.deletedAt = now;
    saving.updatedAt = now;
    round.updatedAt = now;
    draft.challengeAuditLogs.push({
      id: nextAuditLogId(draft.challengeAuditLogs),
      userId: draft.profile.id,
      challengeId: round.id,
      savingId: saving.id,
      action: 'deleted',
      previousValue: previous,
      newValue: challengeSavingSnapshot(saving),
      metadata: { reason: cleanReason(reason), source: 'online', late: saving.savedDate < today },
      createdAt: now,
    });

    const remaining = draft.challengeSavings.filter(
      (entry) => entry.challengeId === round.id && entry.deletedAt === null,
    ).length;
    if (round.status === 'completed' && remaining < CHALLENGE_365_MAX_NUMBER) {
      round.status = 'active';
      round.completedAt = null;
    }

    this.state = draft;
    try {
      this.persist();
    } catch (error) {
      this.state = s;
      throw error;
    }
  }

  async updateSettings(patch: SettingsPatch): Promise<UserSettings> {
    const s = this.load();
    const parsed = settingsPatchSchema.safeParse(patch);
    if (!parsed.success) {
      throw new RepositoryError(parsed.error.issues[0]?.message ?? 'Those settings are not valid.');
    }
    const next: UserSettings = { ...s.settings, ...parsed.data, updatedAt: nowIso() };
    if (next.secondaryReminderEnabled && !next.secondaryReminderTime) {
      throw new RepositoryError('Choose a time for the second reminder.');
    }
    const previous = s.settings;
    s.settings = next;
    try {
      this.persist();
    } catch (error) {
      s.settings = previous;
      throw error;
    }
    return clone(next);
  }

  async updateProfile(patch: ProfilePatch): Promise<Profile> {
    const s = this.load();
    const parsed = profilePatchSchema.safeParse(patch);
    if (!parsed.success) {
      throw new RepositoryError(parsed.error.issues[0]?.message ?? 'Those profile details are not valid.');
    }
    const previous = s.profile;
    s.profile = { ...s.profile, ...parsed.data, updatedAt: nowIso() };
    try {
      this.persist();
    } catch (error) {
      s.profile = previous;
      throw error;
    }
    return clone(s.profile);
  }

  async importData(payload: unknown): Promise<ImportSummary> {
    const s = this.load();
    const today = todayInTimeZone(s.profile.timezone);
    let text: string;
    try {
      text = typeof payload === 'string' ? payload : JSON.stringify(payload);
    } catch {
      throw new RepositoryError('That backup could not be read.');
    }
    const parsed = parseImportText(text, today);
    if (!parsed.ok) throw new RepositoryError(parsed.errors[0] ?? 'That backup is not valid.');

    // Merge into a throwaway copy first so a failed write can never leave half-applied data.
    const draft = clone(s);
    const summary = mergeImport(draft, parsed.payload, today);
    this.state = draft;
    try {
      this.persist();
    } catch (error) {
      this.state = s;
      throw error;
    }
    return summary;
  }

  async exportData(): Promise<ExportPayload> {
    const s = this.load();
    return buildExportPayload(
      {
        profile: s.profile,
        settings: {
          savingsMultiplierMinor: s.settings.savingsMultiplierMinor,
          theme: s.settings.theme,
          reminderEnabled: s.settings.reminderEnabled,
          reminderTime: s.settings.reminderTime,
          secondaryReminderEnabled: s.settings.secondaryReminderEnabled,
          secondaryReminderTime: s.settings.secondaryReminderTime,
          reminderFrequency: s.settings.reminderFrequency,
          reminderDays: [...s.settings.reminderDays],
        },
        rolls: s.rolls,
        transactions: s.transactions,
        challenges: s.challenges,
        challengeSavings: s.challengeSavings,
      },
      nowIso(),
    );
  }

  /* ── sync helpers (used by lib/sync/service.ts) ──────────────────────────── */

  /** Current records for the sync merge (same shape as a snapshot). */
  getSyncState(): SavingsSnapshot {
    return this.snapshot();
  }

  /**
   * Replace the local records with an already-merged state. Theme and sound
   * preferences always stay with this device; everything else is written
   * atomically so a failed write leaves the previous data untouched.
   */
  applySyncState(next: {
    profile: Profile;
    settings: UserSettings;
    rolls: DailyRoll[];
    transactions: SavingsTransaction[];
    auditLogs: AuditLog[];
    challenges: ChallengeRound[];
    challengeSavings: ChallengeSaving[];
    challengeAuditLogs: ChallengeAuditLog[];
  }): void {
    const current = this.load();
    const previous = this.state;
    const draft: LocalData = clone({
      profile: { ...next.profile, id: LOCAL_USER_ID, email: '' },
      settings: {
        ...next.settings,
        userId: LOCAL_USER_ID,
        theme: current.settings.theme,
        soundEnabled: current.settings.soundEnabled,
      },
      rolls: next.rolls,
      transactions: next.transactions,
      auditLogs: next.auditLogs,
      challenges: next.challenges ?? [],
      challengeSavings: next.challengeSavings ?? [],
      challengeAuditLogs: next.challengeAuditLogs ?? [],
    });
    this.state = draft;
    try {
      this.persist();
    } catch (error) {
      this.state = previous;
      throw error;
    }
  }

  /* ── local-only helpers ──────────────────────────────────────────────────── */

  /**
   * Erase every RollSave record on this device and start over with a fresh,
   * empty profile (today un-rolled). Backups stay untouched in other files.
   */
  resetAllData(): void {
    this.state = null;
    const storage = getStorage();
    try {
      storage.removeItem(this.storageKey());
    } catch {
      throw new RepositoryError('RollSave couldn’t clear local storage. Turn off private mode or allow site data, then try again.');
    }
    this.state = createEmptyData();
    this.persist();
    repositoryCache = null;
  }
}

let repositoryCache: LocalRepository | null = null;

/** One shared repository instance for this browser tab. */
export function getLocalRepository(): LocalRepository {
  if (!repositoryCache) repositoryCache = new LocalRepository();
  return repositoryCache;
}
