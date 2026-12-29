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
  ChallengeAuditLog,
  ChallengeRound,
  ChallengeSaving,
  ChallengeStatus,
  DailyRoll,
  Profile,
  RollStatus,
  SavingsTransaction,
  UserSettings,
} from '@/types/domain';
import { CHALLENGE_365_MAX_NUMBER } from '@/lib/config';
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

function normalizeChallengeRound(round: ChallengeRound): ChallengeRound {
  return { ...round, userId: LOCAL_USER_ID, completedAt: round.completedAt ?? null };
}

function normalizeChallengeSaving(saving: ChallengeSaving): ChallengeSaving {
  return {
    ...saving,
    userId: LOCAL_USER_ID,
    deletedAt: saving.deletedAt ?? null,
    source: saving.source ?? 'online',
    syncState: 'synced',
  };
}

function normalizeChallengeLog(log: ChallengeAuditLog): ChallengeAuditLog {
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

  /* 365-Day Challenge rounds: union by id, newest version wins. */
  const challengeById = new Map<string, ChallengeRound>();
  for (const raw of [...(localInput.challenges ?? []), ...(remoteInput.challenges ?? [])]) {
    const round = normalizeChallengeRound(raw);
    const existing = challengeById.get(round.id);
    challengeById.set(round.id, existing ? pickLatest(existing, round) : round);
  }

  const challengeSavingById = new Map<string, ChallengeSaving>();
  for (const raw of [...(localInput.challengeSavings ?? []), ...(remoteInput.challengeSavings ?? [])]) {
    const saving = normalizeChallengeSaving(raw);
    const existing = challengeSavingById.get(saving.id);
    challengeSavingById.set(
      saving.id,
      existing ? pickLatest(existing, saving, (value) => value.deletedAt !== null) : saving,
    );
  }

  /* Drop challenge savings whose round is missing (e.g. from an older device's payload). */
  for (const [id, saving] of challengeSavingById) {
    if (!challengeById.has(saving.challengeId)) challengeSavingById.delete(id);
  }

  const challengeSavingOrder = (a: ChallengeSaving, b: ChallengeSaving): number => {
    const ta = tsMs(a.createdAt);
    const tb = tsMs(b.createdAt);
    if (ta !== tb) return ta - tb; // earliest confirmation wins
    const byStamp = compareStrings(a.createdAt, b.createdAt);
    if (byStamp !== 0) return byStamp;
    return compareStrings(a.id, b.id);
  };

  const activeChallengeByRound = (): Map<string, ChallengeSaving[]> => {
    const map = new Map<string, ChallengeSaving[]>();
    for (const saving of challengeSavingById.values()) {
      if (saving.deletedAt !== null) continue;
      const list = map.get(saving.challengeId);
      if (list) list.push(saving);
      else map.set(saving.challengeId, [saving]);
    }
    return map;
  };

  /* At most one active saving per number within a round. */
  for (const list of activeChallengeByRound().values()) {
    const byNumber = new Map<number, ChallengeSaving[]>();
    for (const saving of list) {
      const group = byNumber.get(saving.number);
      if (group) group.push(saving);
      else byNumber.set(saving.number, [saving]);
    }
    for (const group of byNumber.values()) {
      if (group.length <= 1) continue;
      group.sort(challengeSavingOrder);
      for (const loser of group.slice(1)) {
        challengeSavingById.delete(loser.id);
        conflicts += 1;
      }
    }
  }

  /* At most one active saving per calendar day within a round. */
  for (const list of activeChallengeByRound().values()) {
    const byDate = new Map<string, ChallengeSaving[]>();
    for (const saving of list) {
      const group = byDate.get(saving.savedDate);
      if (group) group.push(saving);
      else byDate.set(saving.savedDate, [saving]);
    }
    for (const group of byDate.values()) {
      if (group.length <= 1) continue;
      group.sort(challengeSavingOrder);
      for (const loser of group.slice(1)) {
        challengeSavingById.delete(loser.id);
        conflicts += 1;
      }
    }
  }

  /* Recompute each round's status from its merged active savings. */
  const finalChallengeByRound = activeChallengeByRound();
  for (const [roundId, round] of challengeById) {
    const active = finalChallengeByRound.get(roundId) ?? [];
    let status: ChallengeStatus = round.status;
    let completedAt = round.completedAt ?? null;
    if (active.length >= CHALLENGE_365_MAX_NUMBER) {
      status = 'completed';
      if (!completedAt) {
        let latest = round.updatedAt;
        for (const saving of active) latest = laterIso(latest, saving.savedAt);
        completedAt = latest;
      }
    } else if (status === 'completed') {
      status = 'active';
      completedAt = null;
    }
    if (status !== round.status || completedAt !== (round.completedAt ?? null)) {
      challengeById.set(roundId, { ...round, status, completedAt });
    }
  }

  /* Only one active round: most progress wins, then earliest start, then id. */
  const activeRounds = [...challengeById.values()].filter((round) => round.status === 'active');
  if (activeRounds.length > 1) {
    activeRounds.sort((a, b) => {
      const countA = (finalChallengeByRound.get(a.id) ?? []).length;
      const countB = (finalChallengeByRound.get(b.id) ?? []).length;
      if (countA !== countB) return countB - countA;
      const ta = tsMs(a.startedAt);
      const tb = tsMs(b.startedAt);
      if (ta !== tb) return ta - tb;
      return compareStrings(a.id, b.id);
    });
    for (const loser of activeRounds.slice(1)) {
      challengeById.set(loser.id, { ...loser, status: 'archived', completedAt: null });
      conflicts += 1;
    }
  }

  const challenges = [...challengeById.values()].sort(
    (a, b) => compareStrings(a.startDate, b.startDate) || compareStrings(a.id, b.id),
  );
  const challengeSavings = [...challengeSavingById.values()].sort(
    (a, b) =>
      compareStrings(a.challengeId, b.challengeId) ||
      compareStrings(a.savedDate, b.savedDate) ||
      a.number - b.number ||
      compareStrings(a.id, b.id),
  );

  /* Challenge audit trail: keep entries for surviving savings, de-duplicate, renumber. */
  const keptChallengeSavingIds = new Set(challengeSavings.map((saving) => saving.id));
  const challengeLogByContent = new Map<string, ChallengeAuditLog>();
  for (const raw of [...(localInput.challengeAuditLogs ?? []), ...(remoteInput.challengeAuditLogs ?? [])]) {
    const log = normalizeChallengeLog(raw);
    if (!keptChallengeSavingIds.has(log.savingId)) continue;
    const { id: _id, ...content } = log;
    const key = stableStringify(content);
    if (!challengeLogByContent.has(key)) challengeLogByContent.set(key, log);
  }
  const sortedChallengeLogs = [...challengeLogByContent.entries()].sort(([keyA, a], [keyB, b]) => {
    const ta = tsMs(a.createdAt);
    const tb = tsMs(b.createdAt);
    if (ta !== tb) return ta - tb;
    return (
      compareStrings(a.createdAt, b.createdAt) ||
      compareStrings(a.savingId, b.savingId) ||
      compareStrings(a.action, b.action) ||
      compareStrings(keyA, keyB)
    );
  });
  const challengeAuditLogs: ChallengeAuditLog[] = sortedChallengeLogs.map(([, log], index) => ({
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
  const localChallengeById = new Map((localInput.challenges ?? []).map((round) => [round.id, round]));
  const localChallengeSavingById = new Map(
    (localInput.challengeSavings ?? []).map((saving) => [saving.id, saving]),
  );
  let challengeRoundsAdded = 0;
  let challengeRoundsUpdated = 0;
  let challengeSavingsAdded = 0;
  let challengeSavingsUpdated = 0;
  const sharedUpdated =
    stableStringify(mergedProfileShared) !== stableStringify(localProfileShared) ||
    stableStringify(mergedSharedSettings) !== stableStringify(localSettingsShared);

  for (const round of challenges) {
    const previous = localChallengeById.get(round.id);
    if (!previous) challengeRoundsAdded += 1;
    else if (
      previous.status !== round.status ||
      (previous.completedAt ?? null) !== (round.completedAt ?? null) ||
      tsMs(previous.updatedAt) !== tsMs(round.updatedAt)
    ) {
      challengeRoundsUpdated += 1;
    }
  }
  for (const saving of challengeSavings) {
    const previous = localChallengeSavingById.get(saving.id);
    if (!previous) challengeSavingsAdded += 1;
    else if (
      previous.number !== saving.number ||
      previous.savedDate !== saving.savedDate ||
      (previous.deletedAt ?? null) !== (saving.deletedAt ?? null) ||
      tsMs(previous.updatedAt) !== tsMs(saving.updatedAt)
    ) {
      challengeSavingsUpdated += 1;
    }
  }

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
    state: {
      profile,
      settings,
      rolls,
      transactions,
      auditLogs,
      challenges,
      challengeSavings,
      challengeAuditLogs,
    },
    base: { profile: mergedProfileShared, settings: mergedSharedSettings },
    summary: {
      rollsAdded,
      rollsUpdated,
      savingsAdded,
      savingsUpdated,
      challengeRoundsAdded,
      challengeRoundsUpdated,
      challengeSavingsAdded,
      challengeSavingsUpdated,
      sharedUpdated,
      conflicts,
    },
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
    challenges: [...state.challenges].sort(
      (a, b) => compareStrings(a.startedAt, b.startedAt) || compareStrings(a.id, b.id),
    ),
    challengeSavings: [...state.challengeSavings].sort(
      (a, b) =>
        compareStrings(a.challengeId, b.challengeId) ||
        compareStrings(a.savedDate, b.savedDate) ||
        a.number - b.number ||
        compareStrings(a.id, b.id),
    ),
    challengeAuditLogs: [...state.challengeAuditLogs].sort((a, b) => compareStrings(a.id, b.id)),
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
    challenges: (payload.challenges ?? []).map((round) => ({
      id: round.id,
      userId: LOCAL_USER_ID,
      startDate: round.startDate,
      status: round.status,
      startedAt: round.startedAt,
      completedAt: round.completedAt ?? null,
      createdAt: round.createdAt,
      updatedAt: round.updatedAt,
    })),
    challengeSavings: (payload.challengeSavings ?? []).map((saving) => ({
      id: saving.id,
      userId: LOCAL_USER_ID,
      challengeId: saving.challengeId,
      number: saving.number,
      amountMinor: saving.amountMinor,
      savedDate: saving.savedDate,
      savedAt: saving.savedAt,
      createdAt: saving.createdAt,
      updatedAt: saving.updatedAt,
      deletedAt: saving.deletedAt ?? null,
      source: saving.source ?? ('online' as const),
      syncState: 'synced' as const,
    })),
    challengeAuditLogs: (payload.challengeAuditLogs ?? []).map((log) => ({
      id: log.id,
      userId: LOCAL_USER_ID,
      challengeId: log.challengeId,
      savingId: log.savingId,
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
