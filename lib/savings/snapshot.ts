import type {
  ChallengeSaving,
  ChallengeSavingSnapshot,
  DailyRoll,
  SavingsTransaction,
  TransactionSnapshot,
} from '@/types/domain';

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

/** Immutable snapshot of a 365-Day Challenge saving, stored in challenge audit logs. */
export function challengeSavingSnapshot(saving: ChallengeSaving): ChallengeSavingSnapshot {
  return {
    number: saving.number,
    amountMinor: saving.amountMinor,
    savedDate: saving.savedDate,
    savedAt: saving.savedAt,
    deletedAt: saving.deletedAt,
  };
}

/** Next numeric audit id for the local store (audit ids are opaque strings in backups). */
export function nextAuditLogId(logs: Array<{ id: string }>): string {
  let max = 0;
  for (const log of logs) {
    const n = Number(log.id);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return String(max + 1);
}
