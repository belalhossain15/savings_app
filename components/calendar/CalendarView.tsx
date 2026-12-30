'use client';

import { useMemo, useState } from 'react';
import {
  CalendarCheck,
  CalendarDays,
  CalendarX,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Hourglass,
  Wallet,
} from 'lucide-react';
import { DiceGlyph } from '@/components/dice/DiceGlyph';
import { AuditTrailDialog } from '@/components/transactions/AuditTrailDialog';
import { DeleteTransactionDialog } from '@/components/transactions/DeleteTransactionDialog';
import {
  EditTransactionDialog,
  type TransactionDialogTarget,
} from '@/components/transactions/EditTransactionDialog';
import { Button, IconButton } from '@/components/ui/Button';
import { Card, IconTile } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToday } from '@/hooks/useToday';
import { formatBDT, formatCompactBDT } from '@/lib/savings/currency';
import {
  WEEKDAY_SHORT_MON,
  formatDateFull,
  formatMonthYear,
  monthKeyOf,
  partsOf,
} from '@/lib/savings/dates';
import {
  buildMonthCalendar,
  earliestCalendarMonth,
  profileStartDate,
  shiftMonth,
  summarizeMonth,
  type CalendarCell,
} from '@/lib/savings/engine';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { cn } from '@/lib/utils';
import { DayDetailDialog } from './DayDetailDialog';

function cellAriaLabel(cell: CalendarCell): string {
  const base = formatDateFull(cell.date);
  switch (cell.state) {
    case 'completed':
      return `${base}: saved ${formatBDT(cell.txn?.amountMinor ?? 0)}`;
    case 'pending_today':
      return `${base}: rolled, waiting for confirmation today`;
    case 'pending_past':
      return `${base}: rolled but not confirmed; late confirmation allowed`;
    case 'missed':
      return `${base}: missed, no roll on this day`;
    case 'not_rolled':
      return `${base}: today, not rolled yet`;
    case 'no_activity':
      return `${base}: before you joined RollSave`;
    case 'future':
      return `${base}: upcoming`;
  }
}

function CalendarDayButton({ cell, onSelect }: { cell: CalendarCell; onSelect: (date: string) => void }) {
  const { day } = partsOf(cell.date);
  const interactive = cell.state !== 'future' && cell.state !== 'no_activity';

  const variant =
    cell.state === 'completed'
      ? 'border-accent-strong bg-accent-soft hover:brightness-[0.97] dark:hover:brightness-110'
      : cell.state === 'pending_today' || cell.state === 'pending_past'
        ? 'border-dashed border-warning-strong bg-warning-soft hover:brightness-[0.98] dark:hover:brightness-110'
        : cell.state === 'missed'
          ? 'border-dashed border-border-control hover:bg-surface-2'
          : cell.state === 'not_rolled'
            ? 'border-primary-ink bg-primary-soft hover:brightness-[0.97] dark:hover:brightness-110'
            : 'cursor-default border-transparent bg-transparent';

  return (
    <button
      type="button"
      onClick={() => onSelect(cell.date)}
      disabled={!interactive}
      aria-label={cellAriaLabel(cell)}
      className={cn(
        'group relative flex min-h-[76px] w-full min-w-0 flex-col items-center justify-between gap-s-3xs rounded-[18px] border p-s-2xs text-center transition-colors duration-150 sm:min-h-[98px] sm:items-stretch sm:p-s-xs sm:text-start',
        variant,
        interactive && 'cursor-pointer active:scale-[0.98]',
      )}
    >
      <span className="flex w-full items-center justify-between gap-s-3xs">
        <span
          className={cn(
            'grid size-6 place-items-center rounded-full text-[13px] font-semibold leading-none',
            cell.isToday ? 'bg-primary text-on-primary shadow-[0_2px_0_0_var(--edge-primary)]' : interactive ? 'text-ink' : 'text-muted',
          )}
        >
          {day}
        </span>
        {cell.isToday ? (
          <span className="hidden text-[10px] font-bold uppercase tracking-[0.08em] text-muted sm:inline">Today</span>
        ) : null}
      </span>

      <span className="flex w-full flex-col items-center gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-s-3xs">
        {cell.state === 'completed' && cell.roll && cell.txn ? (
          <>
            <DiceGlyph value={cell.roll.diceResult} className="size-6 sm:size-7" />
            <span className="text-[10.5px] font-bold leading-none text-ink sm:text-[13px]">
              {formatCompactBDT(cell.txn.amountMinor)}
            </span>
            <CircleCheck className="hidden size-4 shrink-0 text-accent-strong sm:block" aria-hidden />
          </>
        ) : cell.state === 'pending_today' || cell.state === 'pending_past' ? (
          <>
            <DiceGlyph value={cell.roll?.diceResult ?? 1} className="size-6 sm:size-7" muted />
            <span className="text-[10px] font-medium text-warning-strong sm:text-[11.5px]">Pending</span>
          </>
        ) : cell.state === 'missed' ? (
          <span className="w-full break-words text-[10px] font-medium leading-tight text-muted sm:text-[11.5px]">Missed</span>
        ) : cell.state === 'not_rolled' ? (
          <span className="w-full break-words text-[11px] font-semibold leading-tight text-ink sm:text-[12px]">Roll today</span>
        ) : null}
      </span>
    </button>
  );
}

function MonthStat({
  icon: Icon,
  label,
  value,
  tone = 'primary',
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  tone?: 'accent' | 'primary' | 'warning' | 'danger';
}) {
  return (
    <div className="card-3d rounded-[26px] border border-border bg-surface p-s-sm sm:p-s-md">
      <div className="flex items-center gap-s-xs">
        <IconTile icon={Icon} tone={tone} className="size-9 rounded-[13px]" iconClassName="size-[18px]" />
        <p className="min-w-0 flex-1 break-words text-[13px] font-semibold leading-snug text-ink-soft">{label}</p>
      </div>
      <p className="mt-s-sm break-words text-[22px] font-extrabold leading-[1.05] tracking-tight text-ink sm:text-[26px]">{value}</p>
    </div>
  );
}

/** Month calendar with status colors and a day-detail sheet for late confirm / edit / delete / audit. */
export function CalendarView() {
  const profile = useSavingsStore((state) => state.profile)!;
  const rolls = useSavingsStore((state) => state.rolls);
  const transactions = useSavingsStore((state) => state.transactions);

  const today = useToday(profile.timezone);
  const startDate = profileStartDate(profile);
  const currentMonthKey = monthKeyOf(today);
  const earliestMonthKey = useMemo(() => earliestCalendarMonth(profile, rolls), [profile, rolls]);

  /** null = follow the current month (also follows midnight / timezone changes). */
  const [cursor, setCursor] = useState<{ year: number; month: number } | null>(null);
  const activeCursor = useMemo(
    () => cursor ?? { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) },
    [cursor, today],
  );
  const activeMonthKey = monthKeyOf(`${activeCursor.year}-${String(activeCursor.month).padStart(2, '0')}-01`);
  const canGoPrev = activeMonthKey > earliestMonthKey;
  const canGoNext = activeMonthKey < currentMonthKey;
  const isCurrentMonth = activeMonthKey === currentMonthKey;

  const calendar = useMemo(
    () => buildMonthCalendar(activeCursor.year, activeCursor.month, rolls, transactions, today, startDate),
    [activeCursor, rolls, transactions, today, startDate],
  );
  const summary = useMemo(() => summarizeMonth(calendar.cells), [calendar]);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<TransactionDialogTarget | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TransactionDialogTarget | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [auditTarget, setAuditTarget] = useState<{ rollDate: string } | null>(null);
  const [auditOpen, setAuditOpen] = useState(false);

  function goPrev(): void {
    if (!canGoPrev) return;
    setCursor(shiftMonth(activeCursor.year, activeCursor.month, -1));
  }

  function goNext(): void {
    if (!canGoNext) return;
    setCursor(shiftMonth(activeCursor.year, activeCursor.month, 1));
  }

  return (
    <div className="flex flex-col gap-s-md lg:gap-s-lg">
      <PageHeader
        title="Calendar"
        subtitle="Tap any day to confirm a pending roll, edit or delete a saving, or view its audit trail."
      />

      <div className="grid grid-cols-2 gap-s-xs sm:gap-s-sm lg:grid-cols-4">
        <MonthStat icon={Wallet} tone="accent" label="Saved this month" value={formatBDT(summary.savedMinor)} />
        <MonthStat icon={CalendarCheck} tone="primary" label="Days saved" value={String(summary.completedDays)} />
        <MonthStat icon={Hourglass} tone="warning" label="Pending rolls" value={String(summary.pendingDays)} />
        <MonthStat icon={CalendarX} tone="danger" label="Missed days" value={String(summary.missedDays)} />
      </div>

      <Card className="p-s-xs sm:p-s-md">
        <div className="flex items-center justify-between gap-s-xs">
          <IconButton
            label="Previous month"
            variant="secondary"
            size="md"
            onClick={goPrev}
            disabled={!canGoPrev}
          >
            <ChevronLeft className="size-5 rtl:rotate-180" aria-hidden />
          </IconButton>
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-s-2xs">
            <h2
              className="min-w-0 break-words text-center text-xl font-extrabold tracking-tight text-ink sm:text-2xl"
              aria-live="polite"
            >
              {formatMonthYear(activeMonthKey)}
            </h2>
            {!isCurrentMonth ? (
              <Button variant="secondary" size="sm" onClick={() => setCursor(null)}>
                Today
              </Button>
            ) : null}
          </div>
          <IconButton
            label="Next month"
            variant="secondary"
            size="md"
            onClick={goNext}
            disabled={!canGoNext}
          >
            <ChevronRight className="size-5 rtl:rotate-180" aria-hidden />
          </IconButton>
        </div>

        <div className="mt-s-sm grid grid-cols-7 gap-s-3xs sm:mt-s-md sm:gap-s-2xs" role="grid" aria-label={`${formatMonthYear(activeMonthKey)} calendar`}>
          {WEEKDAY_SHORT_MON.map((label) => (
            <div
              key={label}
              role="columnheader"
              className="pb-s-3xs text-center text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted sm:ps-s-3xs sm:text-start sm:text-[11px]"
            >
              <span className="sm:hidden">{label.slice(0, 1)}</span>
              <span className="hidden sm:inline">{label}</span>
            </div>
          ))}
          {calendar.cells.map((cell, index) =>
            cell ? (
              <div key={cell.date} role="gridcell" className="min-w-0">
                <CalendarDayButton cell={cell} onSelect={setSelectedDate} />
              </div>
            ) : (
              <div key={`empty-${index}`} aria-hidden className="min-h-[72px] sm:min-h-[98px]" />
            ),
          )}
        </div>

        <div className="mt-s-md flex flex-wrap items-center gap-x-s-sm gap-y-s-xs border-t border-border pt-s-sm text-[11.5px] font-medium text-muted">
          <span className="inline-flex items-center gap-s-2xs">
            <span className="size-3 rounded-[5px] border border-accent-strong bg-accent-soft" aria-hidden />
            Saved
          </span>
          <span className="inline-flex items-center gap-s-2xs">
            <span className="size-3 rounded-[5px] border border-dashed border-warning-strong bg-warning-soft" aria-hidden />
            Pending roll
          </span>
          <span className="inline-flex items-center gap-s-2xs">
            <span className="size-3 rounded-[5px] border border-dashed border-border-control" aria-hidden />
            Missed
          </span>
          <span className="inline-flex items-center gap-s-2xs">
            <span className="size-3 rounded-[5px] border border-primary-ink bg-primary-soft" aria-hidden />
            Today, not rolled
          </span>
        </div>
      </Card>

      <div className="flex items-start gap-s-xs px-s-3xs text-[13px] leading-relaxed text-muted">
        <CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          Dates use your timezone (<span className="font-semibold text-ink-soft">{profile.timezone}</span>). Pending
          rolls can be confirmed later and count for their original day.
        </p>
      </div>

      <DayDetailDialog
        date={selectedDate}
        today={today}
        startDate={startDate}
        onClose={() => setSelectedDate(null)}
        onEdit={(target) => {
          setEditTarget(target);
          setEditOpen(true);
        }}
        onDelete={(target) => {
          setDeleteTarget(target);
          setDeleteOpen(true);
        }}
        onAudit={(rollDate) => {
          setAuditTarget({ rollDate });
          setAuditOpen(true);
        }}
      />

      <EditTransactionDialog open={editOpen} onClose={() => setEditOpen(false)} target={editTarget} />
      <DeleteTransactionDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} target={deleteTarget} />
      <AuditTrailDialog
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        transactionId={null}
        rollDate={auditTarget?.rollDate ?? null}
      />
    </div>
  );
}
