/**
 * In-browser demo repository (Phase 2 UI preview).
 *
 * Implements the same contract as the real Supabase-backed repository with the
 * same core rules (one roll per local day, pending rolls never count, audit
 * trail on corrections/deletions, multiplier snapshot, merge-skip import).
 * Data lives in localStorage, scoped to the demo user. Nothing here is used
 * when NEXT_PUBLIC_DEMO_MODE is false.
 */

import type { AuthUser } from '@/lib/auth/types';
import { DEFAULT_TIMEZONE, MAX_TXN_MINOR, MIN_TXN_MINOR, STORAGE_KEYS } from '@/lib/config';
import { buildExportPayload, mergeImport, parseImportText } from '@/lib/data/import-json';
import { profilePatchSchema, settingsPatchSchema } from '@/lib/data/schemas';
import { nowIso, todayInTimeZone } from '@/lib/savings/dates';
import { computeTargetMinor, rollDiceValue } from '@/lib/savings/dice';
import { RepositoryError, type ProfilePatch, type SavingsRepository, type SettingsPatch } from '@/lib/savings/repository';
import { nextAuditLogId, transactionSnapshot } from '@/lib/savings/snapshot';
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
import { getErrorMessage, sleep } from '@/lib/utils';
import { createDemoSeed, type DemoSeed } from './fixtures';

interface StoredDemoSeed extends DemoSeed {
  version: number;
}

const DEMO_STORAGE_VERSION = 1;

const LATENCY = {
  load: 240,
  roll: 520,
  confirm: 420,
  edit: 380,
  remove: 360,
  settings: 120,
  profile: 160,
  import: 450,
  export: 120,
} as const;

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

export class DemoRepository implements SavingsRepository {
  private state: DemoSeed | null = null;

  constructor(private user: AuthUser) {}

  /** Keep the cached instance in step with session edits (e.g. a new display name) before reseeding. */
  updateUser(user: AuthUser): void {
    if (user.id !== this.user.id) return;
    this.user = user;
  }

  /* ── persistence ─────────────────────────────────────────────────────────── */

  private storageKey(): string {
    return `${STORAGE_KEYS.demoDataPrefix}${this.user.id}`;
  }

  private load(): DemoSeed {
    if (this.state) return this.state;
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(this.storageKey());
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<StoredDemoSeed>;
          if (
            parsed &&
            parsed.version === DEMO_STORAGE_VERSION &&
            parsed.profile &&
            parsed.settings &&
            Array.isArray(parsed.rolls) &&
            Array.isArray(parsed.transactions) &&
            Array.isArray(parsed.auditLogs)
          ) {
            parsed.profile.email = this.user.email;
            this.state = parsed as DemoSeed;
            return this.state;
          }
        }
      } catch {
        // Corrupt or unavailable storage: fall through and reseed.
      }
    }
    const seed = createDemoSeed(this.user, todayInTimeZone(DEFAULT_TIMEZONE), DEFAULT_TIMEZONE);
    this.state = seed;
    this.persist();
    return seed;
  }

  private persist(): void {
    if (typeof window === 'undefined' || !this.state) return;
    try {
      const stored: StoredDemoSeed = { version: DEMO_STORAGE_VERSION, ...this.state };
      window.localStorage.setItem(this.storageKey(), JSON.stringify(stored));
    } catch {
      // Storage full / blocked (private mode). The demo still works in memory.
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
    });
  }

  /* ── SavingsRepository ───────────────────────────────────────────────────── */

  async loadSnapshot(): Promise<SavingsSnapshot> {
    await sleep(LATENCY.load);
    return this.snapshot();
  }

  async rollToday(): Promise<DailyRoll> {
    await sleep(LATENCY.roll);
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
    this.persist();
    return clone(roll);
  }

  async confirmSaving(rollId: string, options?: { amountMinor?: number }): Promise<SavingsTransaction> {
    await sleep(LATENCY.confirm);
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
    s.transactions.push(txn);
    roll.status = 'completed';
    roll.updatedAt = now;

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
    s.auditLogs.push(log);
    this.persist();
    return clone(txn);
  }

  async editTransaction(transactionId: string, amountMinor: number, reason?: string): Promise<SavingsTransaction> {
    await sleep(LATENCY.edit);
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
    txn.amountMinor = amountMinor;
    txn.updatedAt = now;
    roll.updatedAt = now;

    s.auditLogs.push({
      id: nextAuditLogId(s.auditLogs),
      userId: s.profile.id,
      transactionId: txn.id,
      action: 'edited',
      previousValue: previous,
      newValue: transactionSnapshot(roll, txn),
      metadata: { reason: cleanReason(reason), source: 'online' },
      createdAt: now,
    });
    this.persist();
    return clone(txn);
  }

  async deleteTransaction(transactionId: string, reason?: string): Promise<void> {
    await sleep(LATENCY.remove);
    const s = this.load();
    const txn = s.transactions.find((t) => t.id === transactionId);
    if (!txn) throw new RepositoryError('That saving could not be found.');
    if (txn.deletedAt !== null) return;

    const roll = s.rolls.find((r) => r.id === txn.dailyRollId);
    if (!roll) throw new RepositoryError('The roll for this saving could not be found.');

    const previous = transactionSnapshot(roll, txn);
    const now = nowIso();
    txn.deletedAt = now;
    txn.updatedAt = now;
    roll.status = 'pending';
    roll.updatedAt = now;

    s.auditLogs.push({
      id: nextAuditLogId(s.auditLogs),
      userId: s.profile.id,
      transactionId: txn.id,
      action: 'deleted',
      previousValue: previous,
      newValue: transactionSnapshot(roll, txn),
      metadata: { reason: cleanReason(reason), source: 'online' },
      createdAt: now,
    });
    this.persist();
  }

  async updateSettings(patch: SettingsPatch): Promise<UserSettings> {
    await sleep(LATENCY.settings);
    const s = this.load();
    const parsed = settingsPatchSchema.safeParse(patch);
    if (!parsed.success) {
      throw new RepositoryError(parsed.error.issues[0]?.message ?? 'Those settings are not valid.');
    }
    const next: UserSettings = { ...s.settings, ...parsed.data, updatedAt: nowIso() };
    if (next.secondaryReminderEnabled && !next.secondaryReminderTime) {
      throw new RepositoryError('Choose a time for the second reminder.');
    }
    s.settings = next;
    this.persist();
    return clone(next);
  }

  async updateProfile(patch: ProfilePatch): Promise<Profile> {
    await sleep(LATENCY.profile);
    const s = this.load();
    const parsed = profilePatchSchema.safeParse(patch);
    if (!parsed.success) {
      throw new RepositoryError(parsed.error.issues[0]?.message ?? 'Those profile details are not valid.');
    }
    s.profile = { ...s.profile, ...parsed.data, updatedAt: nowIso() };
    this.persist();
    return clone(s.profile);
  }

  async importData(payload: unknown): Promise<ImportSummary> {
    await sleep(LATENCY.import);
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
    const summary = mergeImport(s, parsed.payload, today);
    this.persist();
    return summary;
  }

  async exportData(): Promise<ExportPayload> {
    await sleep(LATENCY.export);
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
      },
      nowIso(),
    );
  }

  /* ── demo-only helpers ───────────────────────────────────────────────────── */

  /** Wipe this browser's demo records; the next load reseeds fresh sample history. */
  resetDemoData(): void {
    this.state = null;
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(this.storageKey());
    } catch {
      // ignore
    }
  }

  /** Remove every demo record for this user without reseeding (used by "Clear local data"). */
  clearAllData(): void {
    this.resetDemoData();
    repositoryCache.delete(this.user.id);
  }
}

const repositoryCache = new Map<string, DemoRepository>();

/** One demo repository instance per signed-in demo user. */
export function getDemoRepository(user: AuthUser): DemoRepository {
  let repo = repositoryCache.get(user.id);
  if (!repo) {
    repo = new DemoRepository(user);
    repositoryCache.set(user.id, repo);
  }
  return repo;
}

/** Convert repository errors to display strings (kept here so UI code stays small). */
export function repositoryErrorMessage(error: unknown): string {
  if (error instanceof RepositoryError) return error.message;
  return getErrorMessage(error);
}
