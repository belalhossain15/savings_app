import type { DailyRoll, SavingsTransaction } from '@/types/domain';
import { formatDateTime, toDateKey } from '@/lib/savings/dates';
import { formatMinorPlain } from '@/lib/savings/currency';
import { activeTransactionByRoll } from '@/lib/savings/engine';

export function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

/**
 * Savings history as CSV (one row per roll, including pending rolls and rolls
 * whose saving was deleted — those simply have empty transaction columns).
 * Amount columns are plain BDT decimals (e.g. 60.00) so spreadsheets treat them as numbers.
 */
export function buildHistoryCsv(
  rolls: DailyRoll[],
  transactions: SavingsTransaction[],
  timeZone: string,
): string {
  const active = activeTransactionByRoll(transactions);
  const header = [
    'roll_date',
    'dice_result',
    'target_bdt',
    'saved_bdt',
    'status',
    'rolled_at_utc',
    'rolled_at_local',
    'saved_at_utc',
    'saved_at_local',
    'saved_on_utc_date',
    'transaction_id',
    'source',
  ];

  const rows = [...rolls]
    .sort((a, b) => (a.rollDate < b.rollDate ? -1 : a.rollDate > b.rollDate ? 1 : 0))
    .map((roll) => {
      const txn = active.get(roll.id) ?? null;
      return [
        roll.rollDate,
        String(roll.diceResult),
        formatMinorPlain(roll.targetAmountMinor),
        txn ? formatMinorPlain(txn.amountMinor) : '',
        txn ? 'completed' : 'pending',
        roll.rolledAt,
        formatDateTime(roll.rolledAt, timeZone),
        txn?.savedAt ?? '',
        txn ? formatDateTime(txn.savedAt, timeZone) : '',
        txn ? toDateKey(new Date(txn.savedAt), timeZone) : '',
        txn?.id ?? '',
        txn?.source ?? roll.source,
      ].map((cell) => csvEscape(cell));
    });

  return `\uFEFF${[header.join(','), ...rows.map((row) => row.join(','))].join('\r\n')}\r\n`;
}
