'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  CalendarClock,
  CircleCheck,
  History as HistoryIcon,
  Hourglass,
  Info,
  Pencil,
  Trash2,
} from 'lucide-react';
import { DiceGlyph } from '@/components/dice/DiceGlyph';
import type { TransactionDialogTarget } from '@/components/transactions/EditTransactionDialog';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { fireConfetti } from '@/lib/confetti';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateFull, formatDateTime, toDateKey } from '@/lib/savings/dates';
import { playConfirmSound } from '@/lib/sound/synth';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { CalendarDayState, DailyRoll, SavingsTransaction } from '@/types/domain';
import { getErrorMessage } from '@/lib/utils';

function resolveState(
  date: string,
  today: string,
  startDate: string,
  roll: DailyRoll | null,
  txn: SavingsTransaction | null,
): CalendarDayState {
  if (date > today) return 'future';
  if (txn) return 'completed';
  if (roll) return date === today ? 'pending_today' : 'pending_past';
  if (date === today) return 'not_rolled';
  if (date < startDate) return 'no_activity';
  return 'missed';
}

const STATE_BADGE: Record<CalendarDayState, { label: string; tone: 'accent' | 'warning' | 'danger' | 'neutral' | 'primary' }> = {
  completed: { label: 'Saved', tone: 'accent' },
  pending_today: { label: 'Pending · today', tone: 'warning' },
  pending_past: { label: 'Pending · late confirm allowed', tone: 'warning' },
  missed: { label: 'Missed', tone: 'danger' },
  not_rolled: { label: 'Not rolled yet', tone: 'primary' },
  no_activity: { label: 'Before you joined', tone: 'neutral' },
  future: { label: 'Upcoming', tone: 'neutral' },
};

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <dt className="min-w-0 shrink-0 text-[13px] font-medium text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-end text-sm font-semibold text-ink">{children}</dd>
    </div>
  );
}

/** Bottom-sheet dialog with everything that happened (or can still happen) on a calendar day. */
export function DayDetailDialog({
  date,
  today,
  startDate,
  onClose,
  onEdit,
  onDelete,
  onAudit,
}: {
  date: string | null;
  today: string;
  startDate: string;
  onClose: () => void;
  onEdit: (target: TransactionDialogTarget) => void;
  onDelete: (target: TransactionDialogTarget) => void;
  onAudit: (rollDate: string) => void;
}) {
  const rolls = useSavingsStore((state) => state.rolls);
  const transactions = useSavingsStore((state) => state.transactions);
  const auditLogs = useSavingsStore((state) => state.auditLogs);
  const timeZone = useSavingsStore((state) => state.profile?.timezone ?? 'Asia/Dhaka');
  const confirmSaving = useSavingsStore((state) => state.confirmSaving);
  const toast = useUIStore((state) => state.toast);
  const [confirming, setConfirming] = useState(false);

  if (!date) return null;
  const dayKey = date;

  const roll = rolls.find((item) => item.rollDate === dayKey) ?? null;
  const txn = roll
    ? (transactions.find((item) => item.dailyRollId === roll.id && item.deletedAt === null) ?? null)
    : null;
  const state = resolveState(date, today, startDate, roll, txn);
  const badge = STATE_BADGE[state];

  // Audit entries are looked up by calendar date, so history survives a
  // delete followed by a fresh confirmation on the same day.
  const hasAudit = auditLogs.some((log) => (log.newValue?.rollDate ?? log.previousValue?.rollDate) === dayKey);

  const savedOnLaterDay = txn ? toDateKey(new Date(txn.savedAt), timeZone) > dayKey : false;

  async function handleConfirm(): Promise<void> {
    if (!roll || confirming) return;
    setConfirming(true);
    try {
      const created = await confirmSaving(roll.id);
      fireConfetti();
      if (useUIStore.getState().soundEnabled) playConfirmSound();
      toast(
        dayKey === today
          ? `Saved ${formatBDT(created.amountMinor)} for today. Streak secured!`
          : `Late confirmation saved ${formatBDT(created.amountMinor)} for ${formatDateFull(dayKey)}.`,
        'success',
      );
    } catch (error) {
      toast(getErrorMessage(error, 'Could not confirm this saving. Please try again.'), 'error');
    } finally {
      setConfirming(false);
    }
  }

  return (
    <Modal
      open={Boolean(date)}
      onClose={onClose}
      variant="sheet"
      size="md"
      title={formatDateFull(date)}
      description={state === 'pending_past' ? 'Rolled on this day, still waiting for your confirmation.' : undefined}
      icon={
        <span className="grid size-10 place-items-center rounded-[15px] bg-primary-soft text-ink">
          {roll && state !== 'pending_past' && state !== 'missed' ? (
            <DiceGlyph value={roll.diceResult} className="size-7" />
          ) : (
            <CalendarClock className="size-5" aria-hidden />
          )}
        </span>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge tone={badge.tone}>{badge.label}</Badge>
          {savedOnLaterDay && state === 'completed' ? (
            <Badge tone="outline">Confirmed on a later day</Badge>
          ) : null}
        </div>

        {roll ? (
          <dl className="divide-y divide-border rounded-2xl bg-surface-2/70 px-4 py-1">
            <InfoRow label="Dice roll">
              <span className="inline-flex items-center gap-2">
                <DiceGlyph value={roll.diceResult} className="size-6" />
                Rolled a {roll.diceResult}
              </span>
            </InfoRow>
            <InfoRow label="Multiplier">× {formatBDT(roll.multiplierMinor)}</InfoRow>
            <InfoRow label="Target amount">{formatBDT(roll.targetAmountMinor)}</InfoRow>
            <InfoRow label="Rolled at">{formatDateTime(roll.rolledAt, timeZone)}</InfoRow>
            {txn ? (
              <>
                <InfoRow label="Amount saved">
                  <span className="text-accent-strong">{formatBDT(txn.amountMinor)}</span>
                  {txn.amountMinor !== roll.targetAmountMinor ? (
                    <span className="ms-1.5 text-xs font-medium text-muted line-through">
                      {formatBDT(roll.targetAmountMinor)}
                    </span>
                  ) : null}
                </InfoRow>
                <InfoRow label="Confirmed at">{formatDateTime(txn.savedAt, timeZone)}</InfoRow>
              </>
            ) : null}
          </dl>
        ) : null}

        {state === 'completed' && txn && roll ? (
          <>
            <div className="flex items-center gap-2 rounded-2xl bg-surface-2 px-4 py-3 text-[13px] text-ink-soft">
              <CircleCheck className="size-[18px] shrink-0 text-accent-strong" aria-hidden />
              Confirmed and counted toward your totals and streak.
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="soft" onClick={() => onEdit({ roll, transaction: txn })}>
                <Pencil className="size-4" aria-hidden />
                Edit saving
              </Button>
              <Button variant="danger-soft" onClick={() => onDelete({ roll, transaction: txn })}>
                <Trash2 className="size-4" aria-hidden />
                Delete saving
              </Button>
              <Button
                variant="secondary"
                className="col-span-2"
                onClick={() => onAudit(dayKey)}
                disabled={!hasAudit}
                title={hasAudit ? undefined : 'No audit entries recorded yet'}
              >
                <HistoryIcon className="size-4" aria-hidden />
                View audit trail
              </Button>
            </div>
          </>
        ) : null}

        {(state === 'pending_today' || state === 'pending_past') && roll ? (
          <>
            {state === 'pending_past' ? (
              <Alert tone="info" title="You can still confirm this day">
                <p>
                  The roll is bound to {formatDateFull(date)}, so a late confirmation counts for this day and is marked
                  as a late confirm in the audit trail. Only confirm once you&apos;ve really set the money aside.
                </p>
              </Alert>
            ) : (
              <div className="flex items-start gap-2.5 rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
                <Hourglass className="mt-0.5 size-4 shrink-0 text-warning-strong" aria-hidden />
                <p>Set aside {formatBDT(roll.targetAmountMinor)}, then confirm. Pending rolls don’t count until you do.</p>
              </div>
            )}
            <Button variant="primary" size="lg" className="w-full" loading={confirming} onClick={() => void handleConfirm()}>
              {confirming ? null : <CircleCheck className="size-5" aria-hidden />}
              I’ve Saved It · {formatBDT(roll.targetAmountMinor)}
            </Button>
            {hasAudit ? (
              <Button variant="ghost" onClick={() => onAudit(dayKey)}>
                <HistoryIcon className="size-4" aria-hidden />
                View audit trail
              </Button>
            ) : null}
          </>
        ) : null}

        {state === 'not_rolled' ? (
          <>
            <div className="flex items-start gap-2.5 rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
              <Info className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
              <p>You haven’t rolled today yet. Head to the dashboard and roll the dice to set today’s target.</p>
            </div>
            <Link href="/dashboard" onClick={onClose} className="block">
              <Button className="w-full" size="lg">
                Go to today’s roll
              </Button>
            </Link>
          </>
        ) : null}

        {state === 'missed' ? (
          <div className="flex items-start gap-2.5 rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
            <Info className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
            <p>
              The dice weren’t rolled on this day. Rolls can’t be made for past dates — only pending rolls can still be
              confirmed later. Tomorrow is a fresh chance.
            </p>
          </div>
        ) : null}

        {state === 'future' ? (
          <div className="flex items-start gap-2.5 rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
            <Info className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
            <p>This day hasn’t happened yet. Come back on {formatDateFull(date)} for a fresh roll.</p>
          </div>
        ) : null}

        {state === 'no_activity' ? (
          <div className="flex items-start gap-2.5 rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
            <Info className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
            <p>This day is before your RollSave journey began, so there’s nothing to show.</p>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
