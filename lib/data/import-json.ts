import type {
  AuditLog,
  ChallengeAuditLog,
  ChallengeRound,
  ChallengeSaving,
  DailyRoll,
  ExportPayload,
  ImportSummary,
  Profile,
  SavingsTransaction,
} from '@/types/domain';
import { CHALLENGE_365_MAX_NUMBER } from '@/lib/config';
import { challengeAmountMinor } from '@/lib/challenge/engine';
import { nowIso } from '@/lib/savings/dates';
import { activeTransactionByRoll } from '@/lib/savings/engine';
import { challengeSavingSnapshot, nextAuditLogId, transactionSnapshot } from '@/lib/savings/snapshot';
import { exportPayloadSchema } from './schemas';

export type ImportParseResult = { ok: true; payload: ExportPayload } | { ok: false; errors: string[] };

/**
 * Parse and validate an exported RollSave JSON backup.
 * Rejects malformed JSON, wrong shapes, inconsistent targets, duplicate ids and future-dated records.
 */
export function parseImportText(text: string, today: string): ImportParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['That file is not valid JSON.'] };
  }
  const parsed = exportPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.slice(0, 8).map((issue) => {
        const path = issue.path.join('.');
        return path ? `${path}: ${issue.message}` : issue.message;
      }),
    };
  }
  const payload = parsed.data as ExportPayload;
  const issues: string[] = [];
  for (const roll of payload.rolls) {
    if (roll.rollDate > today) {
      issues.push(`Roll ${roll.rollDate} is in the future and cannot be imported.`);
      if (issues.length >= 8) break;
    }
  }
  if (issues.length < 8) {
    for (const round of payload.challenges ?? []) {
      if (round.startDate > today) {
        issues.push(`Challenge starting ${round.startDate} is in the future and cannot be imported.`);
        if (issues.length >= 8) break;
      }
    }
  }
  if (issues.length < 8) {
    for (const saving of payload.challengeSavings ?? []) {
      if (saving.savedDate > today) {
        issues.push(`Challenge saving ${saving.savedDate} is in the future and cannot be imported.`);
        if (issues.length >= 8) break;
      }
    }
  }
  if (issues.length > 0) return { ok: false, errors: issues };
  return { ok: true, payload };
}

export interface ImportTarget {
  profile: Profile;
  rolls: DailyRoll[];
  transactions: SavingsTransaction[];
  auditLogs: AuditLog[];
  challenges: ChallengeRound[];
  challengeSavings: ChallengeSaving[];
  challengeAuditLogs: ChallengeAuditLog[];
}

/**
 * Merge validated import data into existing local records:
 *
 *  - A roll is imported only if no roll exists for its date (and its id is new).
 *  - A transaction is imported only for a roll in the file that has no active
 *    transaction; soft-deleted rows and orphaned transactions are skipped.
 *  - Imported transactions get an audit entry with source "import".
 *  - Existing records are never overwritten or modified.
 *  - 365-Day Challenge rounds/savings follow the same skip-existing rules
 *    (at most one active challenge is imported; duplicate numbers or days within
 *    a round are skipped).
 */
export function mergeImport(target: ImportTarget, payload: ExportPayload, today: string): ImportSummary {
  const summary: ImportSummary = {
    rollsImported: 0,
    rollsSkipped: 0,
    transactionsImported: 0,
    transactionsSkipped: 0,
    challengeRoundsImported: 0,
    challengeRoundsSkipped: 0,
    challengeSavingsImported: 0,
    challengeSavingsSkipped: 0,
  };

  const rollByDate = new Map(target.rolls.map((roll) => [roll.rollDate, roll]));
  const rollById = new Map(target.rolls.map((roll) => [roll.id, roll]));
  const activeByRoll = activeTransactionByRoll(target.transactions);
  const importedRollIds = new Set<string>();
  const now = nowIso();

  for (const incoming of payload.rolls) {
    if (rollByDate.has(incoming.rollDate) || rollById.has(incoming.id)) {
      summary.rollsSkipped += 1;
      continue;
    }
    const roll: DailyRoll = {
      id: incoming.id,
      userId: target.profile.id,
      rollDate: incoming.rollDate,
      diceResult: incoming.diceResult,
      multiplierMinor: incoming.multiplierMinor,
      targetAmountMinor: incoming.targetAmountMinor,
      status: 'pending',
      source: 'import',
      rolledAt: incoming.rolledAt,
      createdAt: incoming.createdAt ?? now,
      updatedAt: now,
      syncState: 'synced',
    };
    target.rolls.push(roll);
    rollByDate.set(roll.rollDate, roll);
    rollById.set(roll.id, roll);
    importedRollIds.add(roll.id);
    summary.rollsImported += 1;
  }

  for (const incoming of payload.transactions) {
    if (incoming.deletedAt) {
      summary.transactionsSkipped += 1;
      continue;
    }
    const roll = rollById.get(incoming.rollId);
    if (!roll || activeByRoll.has(roll.id) || (!importedRollIds.has(roll.id) && roll.status === 'completed')) {
      summary.transactionsSkipped += 1;
      continue;
    }
    const txn: SavingsTransaction = {
      id: incoming.id,
      userId: target.profile.id,
      dailyRollId: roll.id,
      amountMinor: incoming.amountMinor,
      savedAt: incoming.savedAt,
      createdAt: incoming.createdAt,
      updatedAt: incoming.updatedAt ?? incoming.createdAt,
      deletedAt: null,
      source: 'import',
      syncState: 'synced',
    };
    target.transactions.push(txn);
    activeByRoll.set(roll.id, txn);
    roll.status = 'completed';
    roll.updatedAt = now;
    target.auditLogs.push({
      id: nextAuditLogId(target.auditLogs),
      userId: target.profile.id,
      transactionId: txn.id,
      action: 'created',
      previousValue: null,
      newValue: transactionSnapshot(roll, txn),
      metadata: { source: 'import', late: roll.rollDate < today },
      createdAt: now,
    });
    summary.transactionsImported += 1;
  }

  /* ── 365-Day Challenge rounds ───────────────────────────────────────────── */
  const challengeIds = new Set(target.challenges.map((round) => round.id));
  const importedChallengeIds = new Set<string>();
  const incomingRounds = [...(payload.challenges ?? [])].sort(
    (a, b) =>
      (a.startedAt < b.startedAt ? -1 : a.startedAt > b.startedAt ? 1 : 0) ||
      (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  for (const incoming of incomingRounds) {
    if (challengeIds.has(incoming.id)) {
      summary.challengeRoundsSkipped += 1;
      continue;
    }
    if (incoming.status === 'active' && target.challenges.some((round) => round.status === 'active')) {
      summary.challengeRoundsSkipped += 1;
      continue;
    }
    const round: ChallengeRound = {
      id: incoming.id,
      userId: target.profile.id,
      startDate: incoming.startDate,
      status: incoming.status,
      startedAt: incoming.startedAt,
      completedAt: incoming.completedAt,
      createdAt: incoming.createdAt,
      updatedAt: incoming.updatedAt,
    };
    target.challenges.push(round);
    challengeIds.add(round.id);
    importedChallengeIds.add(round.id);
    summary.challengeRoundsImported += 1;
  }

  /* ── 365-Day Challenge savings ──────────────────────────────────────────── */
  const challengeSavingIds = new Set(target.challengeSavings.map((saving) => saving.id));
  const activeNumbersByRound = new Map<string, Set<number>>();
  const activeDatesByRound = new Map<string, Set<string>>();
  for (const saving of target.challengeSavings) {
    if (saving.deletedAt !== null) continue;
    const numbers = activeNumbersByRound.get(saving.challengeId) ?? new Set<number>();
    numbers.add(saving.number);
    activeNumbersByRound.set(saving.challengeId, numbers);
    const dates = activeDatesByRound.get(saving.challengeId) ?? new Set<string>();
    dates.add(saving.savedDate);
    activeDatesByRound.set(saving.challengeId, dates);
  }
  const roundById = new Map(target.challenges.map((round) => [round.id, round]));

  for (const incoming of payload.challengeSavings ?? []) {
    if (incoming.deletedAt !== null || challengeSavingIds.has(incoming.id)) {
      summary.challengeSavingsSkipped += 1;
      continue;
    }
    const round = roundById.get(incoming.challengeId);
    if (!round || (!importedChallengeIds.has(round.id) && round.status !== 'active')) {
      summary.challengeSavingsSkipped += 1;
      continue;
    }
    if (incoming.savedDate > today || incoming.savedDate < round.startDate) {
      summary.challengeSavingsSkipped += 1;
      continue;
    }
    const numbers = activeNumbersByRound.get(round.id) ?? new Set<number>();
    const dates = activeDatesByRound.get(round.id) ?? new Set<string>();
    if (numbers.has(incoming.number) || dates.has(incoming.savedDate) || numbers.size >= CHALLENGE_365_MAX_NUMBER) {
      summary.challengeSavingsSkipped += 1;
      continue;
    }
    const saving: ChallengeSaving = {
      id: incoming.id,
      userId: target.profile.id,
      challengeId: round.id,
      number: incoming.number,
      amountMinor: challengeAmountMinor(incoming.number),
      savedDate: incoming.savedDate,
      savedAt: incoming.savedAt,
      createdAt: incoming.createdAt,
      updatedAt: incoming.updatedAt,
      deletedAt: null,
      source: 'import',
      syncState: 'synced',
    };
    target.challengeSavings.push(saving);
    challengeSavingIds.add(saving.id);
    numbers.add(saving.number);
    dates.add(saving.savedDate);
    activeNumbersByRound.set(round.id, numbers);
    activeDatesByRound.set(round.id, dates);
    target.challengeAuditLogs.push({
      id: nextAuditLogId(target.challengeAuditLogs),
      userId: target.profile.id,
      challengeId: round.id,
      savingId: saving.id,
      action: 'created',
      previousValue: null,
      newValue: challengeSavingSnapshot(saving),
      metadata: { source: 'import', late: saving.savedDate < today },
      createdAt: now,
    });
    round.updatedAt = now;
    if (numbers.size >= CHALLENGE_365_MAX_NUMBER) {
      round.status = 'completed';
      round.completedAt = round.completedAt ?? now;
    }
    summary.challengeSavingsImported += 1;
  }

  return summary;
}

/** Build a versioned JSON backup payload from a snapshot of the user's records. */
export function buildExportPayload(
  source: {
    profile: Profile;
    settings: ExportPayload['settings'];
    rolls: DailyRoll[];
    transactions: SavingsTransaction[];
    challenges: ChallengeRound[];
    challengeSavings: ChallengeSaving[];
  },
  exportedAt: string,
): ExportPayload {
  const rollIdByInternalId = new Map(source.rolls.map((roll) => [roll.id, roll.id]));
  return {
    schemaVersion: 1,
    app: 'RollSave',
    exportedAt,
    profile: {
      displayName: source.profile.displayName,
      timezone: source.profile.timezone,
      currency: source.profile.currency,
    },
    settings: source.settings,
    rolls: [...source.rolls]
      .sort((a, b) => (a.rollDate < b.rollDate ? -1 : 1))
      .map((roll) => ({
        id: roll.id,
        rollDate: roll.rollDate,
        diceResult: roll.diceResult,
        multiplierMinor: roll.multiplierMinor,
        targetAmountMinor: roll.targetAmountMinor,
        status: roll.status,
        source: roll.source,
        rolledAt: roll.rolledAt,
        createdAt: roll.createdAt,
      })),
    transactions: source.transactions
      .filter((txn) => rollIdByInternalId.has(txn.dailyRollId))
      .map((txn) => ({
        id: txn.id,
        rollId: txn.dailyRollId,
        amountMinor: txn.amountMinor,
        savedAt: txn.savedAt,
        createdAt: txn.createdAt,
        updatedAt: txn.updatedAt,
        deletedAt: txn.deletedAt,
      })),
    challenges: [...source.challenges]
      .sort((a, b) =>
        a.startedAt < b.startedAt ? -1 : a.startedAt > b.startedAt ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
      )
      .map((round) => ({
        id: round.id,
        startDate: round.startDate,
        status: round.status,
        startedAt: round.startedAt,
        completedAt: round.completedAt,
        createdAt: round.createdAt,
        updatedAt: round.updatedAt,
      })),
    challengeSavings: [...source.challengeSavings]
      .sort((a, b) =>
        a.savedDate < b.savedDate
          ? -1
          : a.savedDate > b.savedDate
            ? 1
            : a.challengeId < b.challengeId
              ? -1
              : a.challengeId > b.challengeId
                ? 1
                : a.id < b.id
                  ? -1
                  : a.id > b.id
                    ? 1
                    : 0,
      )
      .map((saving) => ({
        id: saving.id,
        challengeId: saving.challengeId,
        number: saving.number,
        amountMinor: saving.amountMinor,
        savedDate: saving.savedDate,
        savedAt: saving.savedAt,
        createdAt: saving.createdAt,
        updatedAt: saving.updatedAt,
        deletedAt: saving.deletedAt,
      })),
  };
}
