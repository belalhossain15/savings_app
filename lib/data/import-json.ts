import type {
  AuditLog,
  DailyRoll,
  ExportPayload,
  ImportSummary,
  Profile,
  SavingsTransaction,
} from '@/types/domain';
import { nowIso } from '@/lib/savings/dates';
import { activeTransactionByRoll } from '@/lib/savings/engine';
import { nextAuditLogId, transactionSnapshot } from '@/lib/savings/snapshot';
import { exportPayloadSchema } from './schemas';

export type ImportParseResult = { ok: true; payload: ExportPayload } | { ok: false; errors: string[] };

/**
 * Parse and validate an exported RollSave JSON backup.
 * Rejects malformed JSON, wrong shapes, inconsistent targets, duplicate ids and future-dated rolls.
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
  if (issues.length > 0) return { ok: false, errors: issues };
  return { ok: true, payload };
}

export interface ImportTarget {
  profile: Profile;
  rolls: DailyRoll[];
  transactions: SavingsTransaction[];
  auditLogs: AuditLog[];
}

/**
 * Merge validated import data into existing records (same semantics as the
 * server-side `import_savings_data` RPC implemented in Phase 3):
 *
 *  - A roll is imported only if no roll exists for its date (and its id is new).
 *  - A transaction is imported only for a roll in the file that has no active
 *    transaction; soft-deleted rows and orphaned transactions are skipped.
 *  - Imported transactions get an audit entry with source "import".
 *  - Existing records are never overwritten or modified.
 */
export function mergeImport(target: ImportTarget, payload: ExportPayload, today: string): ImportSummary {
  const summary: ImportSummary = {
    rollsImported: 0,
    rollsSkipped: 0,
    transactionsImported: 0,
    transactionsSkipped: 0,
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

  return summary;
}

/** Build a versioned JSON backup payload from a snapshot of the user's records. */
export function buildExportPayload(
  source: {
    profile: Profile;
    settings: ExportPayload['settings'];
    rolls: DailyRoll[];
    transactions: SavingsTransaction[];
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
  };
}
