/**
 * Deterministic two-way merge for RollSave sync.
 *
 * Both devices run the same pure function, so after a sync they converge on the
 * same records while keeping the app's rules intact:
 *
 *  - one roll per calendar day: if both devices rolled the same day, the roll
 *    that already has a confirmed saving wins, otherwise the earlier roll wins
 *  - at most one active saving per roll: the others are dropped as conflicts
 *  - edits and deletions travel as the same transaction id with a later
 *    `updatedAt`, so the newest version wins (a deletion always keeps its row)
 *  - audit entries from both devices are kept, de-duplicated and renumbered
 *    deterministically (old numeric ids are opaque and can collide across devices)
 *  - profile + shared settings (multiplier, reminders) use a 3-way merge against
 *    the last synced values, falling back to newest `updatedAt`
 *  - theme and sound stay local to each device
 */

import type {
  AuditLog,
  DailyRoll,
  Profile,
  RollStatus,
  SavingsTransaction,
  UserSettings,
} from '@/types/domain';
import type {
  LocalSyncState,
  SyncBase,
  SyncPayload,
  SyncSharedProfile,
  SyncSharedSettings,
  SyncSummary,
} from '@/types/sync';
import type { ThemePreference } from '@/types/domain';
import { LOCAL_USER_ID } from '@/lib/local/local-repository';

/* ── small deterministic helpers ─────────────────────────────────────────── */

function tsMs(iso: string): number {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

/** JSON stringify with sorted object keys, so equal content always compares equal. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`).join(',')}}`;
}

function laterIso(a: string, b: string): string {
  const ta = tsMs(a);
  const tb = tsMs(b);
  if (ta !== tb) return ta > tb ? a : b;
  return a >= b ? a : b;
}

function earlierIso(a: string, b: string): string {
  const ta = tsMs(a);
  const tb = tsMs(b);
  if (ta !== tb) return ta < tb ? a : b;
  return a <= b ? a : b;
}

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/* ── shared profile / settings ───────────────────────────────────────────── */

export function sharedProfileOf(profile: Pick<Profile, 'displayName' | 'timezone' | 'currency'>): SyncSharedProfile {
  return {
    displayName: profile.displayName,
    timezone: profile.timezone,
    currency: profile.currency,
  };
}

export function sharedSettingsOf(settings: SyncSharedSettings): SyncSharedSettings {
  return {
    savingsMultiplierMinor: settings.savingsMultiplierMinor,
    reminderEnabled: settings.reminderEnabled,
    reminderTime: settings.reminderTime,
    secondaryReminderEnabled: settings.secondaryReminderEnabled,
    secondaryReminderTime: settings.secondaryReminderTime,
    reminderFrequency: settings.reminderFrequency,
    reminderDays: [...settings.reminderDays].sort((a, b) => a - b),
  };
}

/**
 * Field-level 3-way merge. When a synced base exists, only the side that
 * actually changed that field wins, so an edit on the phone (for example the
 * multiplier) and a different edit on the laptop (for example a reminder time)
 * are both kept. If both sides changed the same field (or there is no base
 * yet), the newest `updatedAt` wins with a deterministic tie-break.
 */
function mergeField<T>(
  local: T,
  remote: T,
  base: T | undefined,
  hasBase: boolean,
  localTs: string,
  remoteTs: string,
): T {
  if (hasBase && base !== undefined) {
    const localKey = stableStringify(local);
    const remoteKey = stableStringify(remote);
    const baseKey = stableStringify(base);
    const localChanged = localKey !== baseKey;
    const remoteChanged = remoteKey !== baseKey;
    if (localChanged && !remoteChanged) return local;
    if (remoteChanged && !localChanged) return remote;
    if (!localChanged && !remoteChanged) return local;
  }
  const lt = tsMs(localTs);
  const rt = tsMs(remoteTs);
  if (lt !== rt) return lt > rt ? local : remote;
  return stableStringify(local) >= stableStringify(remote) ? local : remote;
}

/* ── record normalisation / conflict pickers ─────────────────────────────── */

function normalizeRoll(roll: DailyRoll): DailyRoll {
  return { ...roll, userId: LOCAL_USER_ID, syncState: 'synced' };
}

function normalizeTransaction(txn: SavingsTransaction): SavingsTransaction {
  return {
    ...txn,
    userId: LOCAL_USER_ID,
    deletedAt: txn.deletedAt ?? null,
    source: txn.source ?? 'online',
    syncState: 'synced',
  };
}

function normalizeLog(log: AuditLog): AuditLog {
  return { ...log, userId: LOCAL_USER_ID, metadata: { ...log.metadata } };
}

/** Newest `updatedAt` wins; ties resolve deterministically (tombstones win for transactions). */
function pickLatest<T extends { updatedAt: string }>(
  a: T,
  b: T,
  isDeleted?: (value: T) => boolean,
): T {
  const ta = tsMs(a.updatedAt);
  const tb = tsMs(b.updatedAt);
  if (ta !== tb) return ta > tb ? a : b;
  if (isDeleted) {
    const da = isDeleted(a);
    const db = isDeleted(b);
    if (da !== db) return da ? a : b;
  }
  return stableStringify(a) >= stableStringify(b) ? a : b;
}

/* ── main merge ──────────────────────────────────────────────────────────── */

export interface MergeSyncResult {
  state: LocalSyncState;
  base: SyncBase;
  summary: SyncSummary;
}

export function mergeSyncState(
  localInput: LocalSyncState,
  remoteInput: LocalSyncState,
  base?: SyncBase | null,
): MergeSyncResult {
  /* Profile + shared settings (theme/sound stay with the local device). */
  const hasBase = Boolean(base?.profile && base?.settings);
  const baseProfile = base?.profile ? sharedProfileOf(base.profile) : null;
  const baseSettings = base?.settings ? sharedSettingsOf(base.settings) : null;
  const localProfileShared = sharedProfileOf(localInput.profile);
  const remoteProfileShared = sharedProfileOf(remoteInput.profile);
  const localSettingsShared = sharedSettingsOf(localInput.settings);
  const remoteSettingsShared = sharedSettingsOf(remoteInput.settings);
  const profileTs = [localInput.profile.updatedAt, remoteInput.profile.updatedAt] as const;
  const settingsTs = [localInput.settings.updatedAt, remoteInput.settings.updatedAt] as const;

  const mergedProfileShared: SyncSharedProfile = {
    displayName: mergeField(
      localProfileShared.displayName,
      remoteProfileShared.displayName,
      baseProfile?.displayName,
      hasBase,
      ...profileTs,
    ),
    timezone: mergeField(
      localProfileShared.timezone,
      remoteProfileShared.timezone,
      baseProfile?.timezone,
      hasBase,
      ...profileTs,
    ),
    currency: mergeField(
      localProfileShared.currency,
      remoteProfileShared.currency,
      baseProfile?.currency,
      hasBase,
      ...profileTs,
    ),
  };
  const profile: Profile = {
    id: LOCAL_USER_ID,
    email: '',
    ...mergedProfileShared,
    createdAt: earlierIso(localInput.profile.createdAt, remoteInput.profile.createdAt),
    updatedAt: laterIso(localInput.profile.updatedAt, remoteInput.profile.updatedAt),
  };

  const mergedSharedSettings: SyncSharedSettings = {
    savingsMultiplierMinor: mergeField(
      localSettingsShared.savingsMultiplierMinor,
      remoteSettingsShared.savingsMultiplierMinor,
      baseSettings?.savingsMultiplierMinor,
      hasBase,
      ...settingsTs,
    ),
    reminderEnabled: mergeField(
      localSettingsShared.reminderEnabled,
      remoteSettingsShared.reminderEnabled,
      baseSettings?.reminderEnabled,
      hasBase,
      ...settingsTs,
    ),
    reminderTime: mergeField(
      localSettingsShared.reminderTime,
      remoteSettingsShared.reminderTime,
      baseSettings?.reminderTime,
      hasBase,
      ...settingsTs,
    ),
    secondaryReminderEnabled: mergeField(
      localSettingsShared.secondaryReminderEnabled,
      remoteSettingsShared.secondaryReminderEnabled,
      baseSettings?.secondaryReminderEnabled,
      hasBase,
      ...settingsTs,
    ),
    secondaryReminderTime: mergeField(
      localSettingsShared.secondaryReminderTime,
      remoteSettingsShared.secondaryReminderTime,
      baseSettings?.secondaryReminderTime,
      hasBase,
      ...settingsTs,
    ),
    reminderFrequency: mergeField(
      localSettingsShared.reminderFrequency,
      remoteSettingsShared.reminderFrequency,
      baseSettings?.reminderFrequency,
      hasBase,
      ...settingsTs,
    ),
    reminderDays: mergeField(
      localSettingsShared.reminderDays,
      remoteSettingsShared.reminderDays,
      baseSettings?.reminderDays,
      hasBase,
      ...settingsTs,
    ),
  };
  const settings: UserSettings = {
    ...localInput.settings,
    ...mergedSharedSettings,
    theme: localInput.settings.theme,
    soundEnabled: localInput.settings.soundEnabled,
    userId: LOCAL_USER_ID,
    updatedAt: laterIso(localInput.settings.updatedAt, remoteInput.settings.updatedAt),
  };

  /* Rolls: union by id, newest version wins for the same id. */
  const rollsById = new Map<string, DailyRoll>();
  for (const raw of [...localInput.rolls, ...remoteInput.rolls]) {
    const roll = normalizeRoll(raw);
    const existing = rollsById.get(roll.id);
    rollsById.set(roll.id, existing ? pickLatest(existing, roll) : roll);
  }

  /* Transactions: union by id, newest version wins (deletions are tombstones). */
  const txnsById = new Map<string, SavingsTransaction>();
  for (const raw of [...localInput.transactions, ...remoteInput.transactions]) {
    const txn = normalizeTransaction(raw);
    const existing = txnsById.get(txn.id);
    txnsById.set(
      txn.id,
      existing ? pickLatest(existing, txn, (value) => value.deletedAt !== null) : txn,
    );
  }

  let conflicts = 0;

  /* One roll per calendar day: keep one roll per date, drop the other roll and its savings. */
  const activeRollIds = new Set<string>();
  for (const txn of txnsById.values()) {
    if (txn.deletedAt === null) activeRollIds.add(txn.dailyRollId);
  }
  const rollsByDate = new Map<string, DailyRoll[]>();
  for (const roll of rollsById.values()) {
    const list = rollsByDate.get(roll.rollDate);
    if (list) list.push(roll);
    else rollsByDate.set(roll.rollDate, [roll]);
  }
  const droppedRollIds = new Set<string>();
  for (const list of rollsByDate.values()) {
    if (list.length <= 1) continue;
    const sorted = [...list].sort((a, b) => {
      const aActive = activeRollIds.has(a.id) ? 0 : 1;
      const bActive = activeRollIds.has(b.id) ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      const ta = tsMs(a.rolledAt);
      const tb = tsMs(b.rolledAt);
      if (ta !== tb) return ta - tb; // earlier roll wins
      const byStamp = compareStrings(a.rolledAt, b.rolledAt);
      if (byStamp !== 0) return byStamp;
      return compareStrings(a.id, b.id);
    });
    for (const loser of sorted.slice(1)) {
      droppedRollIds.add(loser.id);
      conflicts += 1;
    }
  }
  for (const rollId of droppedRollIds) {
    rollsById.delete(rollId);
    for (const [txnId, txn] of txnsById) {
      if (txn.dailyRollId === rollId) txnsById.delete(txnId);
    }
  }

  /* At most one active saving per roll: earliest confirmation wins, extras are dropped. */
  const txnsByRoll = new Map<string, SavingsTransaction[]>();
  for (const txn of txnsById.values()) {
    if (!rollsById.has(txn.dailyRollId)) {
      txnsById.delete(txn.id); // orphan from a dropped roll
      continue;
    }
    const list = txnsByRoll.get(txn.dailyRollId);
    if (list) list.push(txn);
    else txnsByRoll.set(txn.dailyRollId, [txn]);
  }
  for (const list of txnsByRoll.values()) {
    const active = list.filter((txn) => txn.deletedAt === null);
    if (active.length <= 1) continue;
    active.sort((a, b) => {
      const ta = tsMs(a.createdAt);
      const tb = tsMs(b.createdAt);
      if (ta !== tb) return ta - tb;
      const byStamp = compareStrings(a.createdAt, b.createdAt);
      if (byStamp !== 0) return byStamp;
      return compareStrings(a.id, b.id);
    });
    for (const loser of active.slice(1)) {
      txnsById.delete(loser.id);
      conflicts += 1;
    }
  }

  /* Recompute roll status + updatedAt from the merged savings. */
  const keptTxnsByRoll = new Map<string, SavingsTransaction[]>();
  for (const txn of txnsById.values()) {
    const list = keptTxnsByRoll.get(txn.dailyRollId);
    if (list) list.push(txn);
    else keptTxnsByRoll.set(txn.dailyRollId, [txn]);
  }
  for (const [rollId, roll] of rollsById) {
    const list = keptTxnsByRoll.get(rollId) ?? [];
    let updatedAt = roll.updatedAt;
    for (const txn of list) updatedAt = laterIso(updatedAt, txn.updatedAt);
    const status: RollStatus = list.some((txn) => txn.deletedAt === null) ? 'completed' : 'pending';
    rollsById.set(rollId, { ...roll, status, updatedAt });
  }

  const rolls = [...rollsById.values()].sort(
    (a, b) => compareStrings(a.rollDate, b.rollDate) || compareStrings(a.id, b.id),
  );
  const transactions = [...txnsById.values()].sort(
    (a, b) =>
      compareStrings(a.dailyRollId, b.dailyRollId) ||
      compareStrings(a.createdAt, b.createdAt) ||
      compareStrings(a.id, b.id),
  );

  /* Audit trail: keep entries for surviving savings, de-duplicate, renumber deterministically. */
  const keptTxnIds = new Set(transactions.map((txn) => txn.id));
  const logByContent = new Map<string, AuditLog>();
  for (const raw of [...localInput.auditLogs, ...remoteInput.auditLogs]) {
    const log = normalizeLog(raw);
    if (!keptTxnIds.has(log.transactionId)) continue;
    const { id: _id, ...content } = log;
    const key = stableStringify(content);
    if (!logByContent.has(key)) logByContent.set(key, log);
  }
  const sortedLogs = [...logByContent.entries()].sort(([keyA, a], [keyB, b]) => {
    const ta = tsMs(a.createdAt);
    const tb = tsMs(b.createdAt);
    if (ta !== tb) return ta - tb;
    return (
      compareStrings(a.createdAt, b.createdAt) ||
      compareStrings(a.transactionId, b.transactionId) ||
      compareStrings(a.action, b.action) ||
      compareStrings(keyA, keyB)
    );
  });
  const auditLogs: AuditLog[] = sortedLogs.map(([, log], index) => ({
    ...log,
    id: String(index + 1),
    userId: LOCAL_USER_ID,
  }));

  /* Summary relative to what this device had before the merge. */
  const localRollsById = new Map(localInput.rolls.map((roll) => [roll.id, roll]));
  const localTxnsById = new Map(localInput.transactions.map((txn) => [txn.id, txn]));
  let rollsAdded = 0;
  let rollsUpdated = 0;
  let savingsAdded = 0;
  let savingsUpdated = 0;
  const sharedUpdated =
    stableStringify(mergedProfileShared) !== stableStringify(localProfileShared) ||
    stableStringify(mergedSharedSettings) !== stableStringify(localSettingsShared);

  for (const roll of rolls) {
    const previous = localRollsById.get(roll.id);
    if (!previous) rollsAdded += 1;
    else if (previous.status !== roll.status || tsMs(previous.updatedAt) !== tsMs(roll.updatedAt)) {
      rollsUpdated += 1;
    }
  }
  for (const txn of transactions) {
    const previous = localTxnsById.get(txn.id);
    if (!previous) savingsAdded += 1;
    else if (
      previous.amountMinor !== txn.amountMinor ||
      (previous.deletedAt ?? null) !== (txn.deletedAt ?? null) ||
      tsMs(previous.updatedAt) !== tsMs(txn.updatedAt)
    ) {
      savingsUpdated += 1;
    }
  }

  return {
    state: { profile, settings, rolls, transactions, auditLogs },
    base: { profile: mergedProfileShared, settings: mergedSharedSettings },
    summary: { rollsAdded, rollsUpdated, savingsAdded, savingsUpdated, sharedUpdated, conflicts },
  };
}

/* ── wire conversion ─────────────────────────────────────────────────────── */

/** Build the payload sent to the other device (shared fields only — no theme/sound). */
export function buildSyncPayload(state: LocalSyncState, exportedAt: string): SyncPayload {
  return {
    schemaVersion: 1,
    app: 'RollSave',
    exportedAt,
    profile: {
      ...sharedProfileOf(state.profile),
      createdAt: state.profile.createdAt,
      updatedAt: state.profile.updatedAt,
    },
    settings: {
      ...sharedSettingsOf(state.settings),
      updatedAt: state.settings.updatedAt,
    },
    rolls: [...state.rolls].sort(
      (a, b) => compareStrings(a.rollDate, b.rollDate) || compareStrings(a.id, b.id),
    ),
    transactions: [...state.transactions].sort(
      (a, b) =>
        compareStrings(a.dailyRollId, b.dailyRollId) ||
        compareStrings(a.createdAt, b.createdAt) ||
        compareStrings(a.id, b.id),
    ),
    auditLogs: [...state.auditLogs].sort((a, b) => compareStrings(a.id, b.id)),
  };
}

/** Convert a validated payload from another device into local state for merging. */
export function payloadToLocalState(
  payload: SyncPayload,
  preferences: { theme: ThemePreference; soundEnabled: boolean },
): LocalSyncState {
  return {
    profile: {
      id: LOCAL_USER_ID,
      email: '',
      displayName: payload.profile.displayName,
      timezone: payload.profile.timezone,
      currency: payload.profile.currency,
      createdAt: payload.profile.createdAt,
      updatedAt: payload.profile.updatedAt,
    },
    settings: {
      userId: LOCAL_USER_ID,
      ...sharedSettingsOf(payload.settings),
      theme: preferences.theme,
      soundEnabled: preferences.soundEnabled,
      updatedAt: payload.settings.updatedAt,
    },
    rolls: payload.rolls.map((roll) => ({
      id: roll.id,
      userId: LOCAL_USER_ID,
      rollDate: roll.rollDate,
      diceResult: roll.diceResult as DailyRoll['diceResult'],
      multiplierMinor: roll.multiplierMinor,
      targetAmountMinor: roll.targetAmountMinor,
      status: roll.status,
      source: roll.source,
      rolledAt: roll.rolledAt,
      createdAt: roll.createdAt,
      updatedAt: roll.updatedAt,
      syncState: 'synced' as const,
    })),
    transactions: payload.transactions.map((txn) => ({
      id: txn.id,
      userId: LOCAL_USER_ID,
      dailyRollId: txn.dailyRollId,
      amountMinor: txn.amountMinor,
      savedAt: txn.savedAt,
      createdAt: txn.createdAt,
      updatedAt: txn.updatedAt,
      deletedAt: txn.deletedAt ?? null,
      source: txn.source ?? ('online' as const),
      syncState: 'synced' as const,
    })),
    auditLogs: payload.auditLogs.map((log) => ({
      id: log.id,
      userId: LOCAL_USER_ID,
      transactionId: log.transactionId,
      action: log.action,
      previousValue: log.previousValue,
      newValue: log.newValue,
      metadata: {
        ...(log.metadata.reason !== undefined ? { reason: log.metadata.reason } : {}),
        ...(log.metadata.source !== undefined ? { source: log.metadata.source } : {}),
        ...(log.metadata.late !== undefined ? { late: log.metadata.late } : {}),
      },
      createdAt: log.createdAt,
    })),
  };
}
