import type { DailyRoll, SavingsTransaction, TransactionSnapshot } from '@/types/domain';

/** Immutable snapshot of a transaction's money-relevant fields, stored in audit logs. */
export function transactionSnapshot(roll: DailyRoll, txn: SavingsTransaction): TransactionSnapshot {
  return {
    rollDate: roll.rollDate,
    diceResult: roll.diceResult,
    targetAmountMinor: roll.targetAmountMinor,
    amountMinor: txn.amountMinor,
    savedAt: txn.savedAt,
    deletedAt: txn.deletedAt,
  };
}

/** Next numeric audit id for stores that do not have a database sequence (demo repo, imports). */
export function nextAuditLogId(logs: Array<{ id: string }>): string {
  let max = 0;
  for (const log of logs) {
    const n = Number(log.id);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return String(max + 1);
}
