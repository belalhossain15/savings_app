'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarCheck,
  CircleCheck,
  Dices,
  History as HistoryIcon,
  Hourglass,
  Pencil,
  Search,
  SearchX,
  Trash2,
  X,
} from '@/components/ui/icons';
import { DiceGlyph } from '@/components/dice/DiceGlyph';
import { AuditTrailDialog } from '@/components/transactions/AuditTrailDialog';
import { DeleteTransactionDialog } from '@/components/transactions/DeleteTransactionDialog';
import {
  EditTransactionDialog,
  type TransactionDialogTarget,
} from '@/components/transactions/EditTransactionDialog';
import { Badge } from '@/components/ui/Badge';
import { Button, IconButton } from '@/components/ui/Button';
import { buttonClassName } from '@/components/ui/button-styles';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { StatTile } from '@/components/ui/StatTile';
import { useBusyAction } from '@/hooks/useBusyAction';
import { useToday } from '@/hooks/useToday';
import { fireConfetti } from '@/lib/confetti';
import { haptic } from '@/lib/haptics';
import { formatBDT, minorToInput } from '@/lib/savings/currency';
import {
  formatDateFull,
  formatDateLong,
  formatDateMedium,
  formatDateShort,
  formatMonthYear,
  monthKeyOf,
  monthName,
  partsOf,
  weekdayLong,
  weekdayShort,
} from '@/lib/savings/dates';
import {
  auditedRollDates,
  buildHistoryEntries,
  monthsWithActivity,
  type HistoryEntry,
} from '@/lib/savings/engine';
import { playConfirmSound } from '@/lib/sound/synth';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import { cn, getErrorMessage } from '@/lib/utils';

const PAGE_SIZE = 40;

type StatusFilter = 'all' | 'completed' | 'pending';

function entryMatchesQuery(entry: HistoryEntry, rawQuery: string): boolean {
  const tokens = rawQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const { roll, txn } = entry;
  const haystack = [
    roll.rollDate,
    formatDateFull(roll.rollDate),
    formatDateLong(roll.rollDate),
    formatDateMedium(roll.rollDate),
    formatDateShort(roll.rollDate),
    weekdayLong(roll.rollDate),
    `rolled ${roll.diceResult}`,
    `dice ${roll.diceResult}`,
    String(roll.diceResult),
    minorToInput(roll.targetAmountMinor),
    formatBDT(roll.targetAmountMinor),
    txn ? minorToInput(txn.amountMinor) : '',
    txn ? formatBDT(txn.amountMinor) : '',
    txn ? 'saved completed confirmed' : 'pending not confirmed',
  ]
    .join(' ')
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

function HistoryRow({
  entry,
  confirming,
  confirmDisabled,
  onConfirm,
  onEdit,
  onDelete,
  onAudit,
  hasAudit,
}: {
  entry: HistoryEntry;
  confirming: boolean;
  confirmDisabled: boolean;
  onConfirm: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAudit: () => void;
  hasAudit: boolean;
}) {
  const { roll, txn, state } = entry;
  const parts = partsOf(roll.rollDate);
  const completed = state === 'completed' && txn;

  return (
    <li className="flex flex-col gap-s-xs py-s-sm last:pb-0 sm:flex-row sm:items-center sm:gap-s-sm">
      <div className="flex min-w-0 flex-1 items-center gap-s-xs">
        <div
          className={cn(
            'grid w-[52px] shrink-0 place-items-center rounded-tile py-s-2xs',
            completed ? 'bg-primary-soft text-ink' : 'border border-dashed border-border-control text-muted',
          )}
        >
          <span
            className={cn(
              'text-micro font-medium uppercase leading-none tracking-[0.08em]',
              completed && 'text-ink-soft',
            )}
          >
            {weekdayShort(roll.rollDate)}
          </span>
          <span className="mt-s-3xs text-heading-sm font-semibold leading-none tracking-tight text-ink">{parts.day}</span>
          <span className={cn('mt-s-3xs text-micro font-medium leading-none', completed && 'text-ink-soft')}>
            {monthName(parts.month, true)}
          </span>
        </div>

        <DiceGlyph value={roll.diceResult} className="size-9" muted={!completed} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-s-2xs gap-y-s-3xs">
            <p className="text-input font-semibold tracking-tight text-ink numeric">
              {completed ? formatBDT(txn.amountMinor) : formatBDT(roll.targetAmountMinor)}
            </p>
            {completed ? (
              <Badge tone="accent">
                <Icon icon={CircleCheck} size="xs" />
                Saved
              </Badge>
            ) : state === 'pending_past' ? (
              <Badge tone="warning">
                <Icon icon={Hourglass} size="xs" />
                Pending · confirm late
              </Badge>
            ) : (
              <Badge tone="primary">
                <Icon icon={Hourglass} size="xs" />
                Pending · confirm today
              </Badge>
            )}
          </div>
          <p className="mt-s-3xs break-words text-caption leading-snug text-muted">
            Rolled {roll.diceResult} × {formatBDT(roll.multiplierMinor)} = {formatBDT(roll.targetAmountMinor)}
            {completed && txn.amountMinor !== roll.targetAmountMinor
              ? ` · target was ${formatBDT(roll.targetAmountMinor)}`
              : ''}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-s-2xs ps-16 sm:justify-end sm:ps-0">
        {completed ? (
          <>
            <Button variant="soft" size="sm" onClick={onEdit}>
              <Icon icon={Pencil} size="sm" />
              Edit
            </Button>
            <IconButton label={`Audit trail for ${formatDateLong(roll.rollDate)}`} variant="secondary" size="icon-sm" onClick={onAudit}>
              <Icon icon={HistoryIcon} size="md" />
            </IconButton>
            <IconButton
              label={`Delete saving for ${formatDateLong(roll.rollDate)}`}
              variant="danger-soft"
              size="icon-sm"
              onClick={onDelete}
            >
              <Icon icon={Trash2} size="md" />
            </IconButton>
          </>
        ) : (
          <>
            <Button
              variant="primary"
              size="sm"
              loading={confirming}
              disabled={confirmDisabled}
              onClick={onConfirm}
            >
              {confirming ? null : <Icon icon={CircleCheck} size="sm" />}
              {confirming ? 'Saving…' : 'I’ve Saved It'}
            </Button>
            {hasAudit ? (
              <IconButton
                label={`Audit trail for ${formatDateLong(roll.rollDate)}`}
                variant="secondary"
                size="icon-sm"
                onClick={onAudit}
              >
                <Icon icon={HistoryIcon} size="md" />
              </IconButton>
            ) : null}
          </>
        )}
      </div>
    </li>
  );
}

/** Full savings history with search, filters, totals and edit/delete/audit actions. */
export function HistoryView() {
  const profile = useSavingsStore((state) => state.profile)!;
  const rolls = useSavingsStore((state) => state.rolls);
  const transactions = useSavingsStore((state) => state.transactions);
  const auditLogs = useSavingsStore((state) => state.auditLogs);
  const confirmSaving = useSavingsStore((state) => state.confirmSaving);
  const toast = useUIStore((state) => state.toast);

  const today = useToday(profile.timezone);

  const [query, setQuery] = useState('');
  const [month, setMonth] = useState('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [visible, setVisible] = useState(PAGE_SIZE);

  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [, beginConfirm, endConfirm] = useBusyAction();
  const [editTarget, setEditTarget] = useState<TransactionDialogTarget | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TransactionDialogTarget | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [auditTarget, setAuditTarget] = useState<{ rollDate: string } | null>(null);
  const [auditOpen, setAuditOpen] = useState(false);

  const allEntries = useMemo(() => buildHistoryEntries(rolls, transactions, today), [rolls, transactions, today]);

  /** Dates with at least one audit entry (kept even after a delete + re-confirm). */
  const auditedDates = useMemo(() => auditedRollDates(auditLogs), [auditLogs]);

  const monthOptions = useMemo(() => {
    const set = new Set<string>(monthsWithActivity(rolls));
    set.add(monthKeyOf(today));
    return ['all', ...Array.from(set).sort((a, b) => (a < b ? 1 : -1))];
  }, [rolls, today]);

  // If the selected month no longer exists (e.g. data was cleared or replaced), fall back to
  // all months without needing an effect: the invalid value is simply ignored.
  const effectiveMonth = month !== 'all' && monthOptions.includes(month) ? month : 'all';

  const filtered = useMemo(() => {
    return allEntries.filter((entry) => {
      if (effectiveMonth !== 'all' && monthKeyOf(entry.roll.rollDate) !== effectiveMonth) return false;
      if (status === 'completed' && entry.state !== 'completed') return false;
      if (status === 'pending' && entry.state === 'completed') return false;
      return entryMatchesQuery(entry, query);
    });
  }, [allEntries, effectiveMonth, status, query]);

  const totals = useMemo(() => {
    let savedMinor = 0;
    let completedCount = 0;
    let pendingCount = 0;
    for (const entry of filtered) {
      if (entry.txn) {
        savedMinor += entry.txn.amountMinor;
        completedCount += 1;
      } else {
        pendingCount += 1;
      }
    }
    return { savedMinor, completedCount, pendingCount };
  }, [filtered]);

  const groups = useMemo(() => {
    const out: Array<{ monthKey: string; savedMinor: number; count: number; entries: HistoryEntry[] }> = [];
    for (const entry of filtered.slice(0, visible)) {
      const mk = monthKeyOf(entry.roll.rollDate);
      let group = out[out.length - 1];
      if (!group || group.monthKey !== mk) {
        group = { monthKey: mk, savedMinor: 0, count: 0, entries: [] };
        out.push(group);
      }
      group.entries.push(entry);
      group.count += 1;
      if (entry.txn) group.savedMinor += entry.txn.amountMinor;
    }
    return out;
  }, [filtered, visible]);

  const hasFilters = query.trim() !== '' || effectiveMonth !== 'all' || status !== 'all';

  // Any filter change starts back at the first page of results.
  function handleQueryChange(value: string): void {
    setQuery(value);
    setVisible(PAGE_SIZE);
  }

  function handleMonthChange(value: string): void {
    setMonth(value);
    setVisible(PAGE_SIZE);
  }

  function handleStatusChange(value: StatusFilter): void {
    setStatus(value);
    setVisible(PAGE_SIZE);
  }

  function clearFilters(): void {
    setQuery('');
    setMonth('all');
    setStatus('all');
    setVisible(PAGE_SIZE);
  }

  async function handleConfirm(entry: HistoryEntry): Promise<void> {
    if (!beginConfirm()) return;
    setConfirmingId(entry.roll.id);
    try {
      const txn = await confirmSaving(entry.roll.id);
      haptic('success');
      fireConfetti();
      if (useUIStore.getState().soundEnabled) playConfirmSound();
      toast(`Saving confirmed for ${formatDateMedium(entry.roll.rollDate)} · ${formatBDT(txn.amountMinor)}`, 'success');
    } catch (error) {
      haptic('error');
      toast(getErrorMessage(error, 'Could not confirm this saving. Please try again.'), 'error');
    } finally {
      setConfirmingId(null);
      endConfirm();
    }
  }

  function openEdit(entry: HistoryEntry): void {
    if (!entry.txn) return;
    setEditTarget({ roll: entry.roll, transaction: entry.txn });
    setEditOpen(true);
  }

  function openDelete(entry: HistoryEntry): void {
    if (!entry.txn) return;
    setDeleteTarget({ roll: entry.roll, transaction: entry.txn });
    setDeleteOpen(true);
  }

  function openAudit(entry: HistoryEntry): void {
    setAuditTarget({ rollDate: entry.roll.rollDate });
    setAuditOpen(true);
  }

  return (
    <div className="flex flex-col gap-s-md lg:gap-s-lg">
      <PageHeader
        title="History"
        subtitle="Every roll and confirmed saving. Pending rolls don’t count toward totals until you confirm them."
      />

      <div className="grid grid-cols-1 gap-s-sm sm:grid-cols-3">
        <StatTile
          icon={CircleCheck}
          tone="accent"
          label={hasFilters ? 'Saved in these results' : 'Total saved (all time)'}
          value={formatBDT(totals.savedMinor)}
          valueClassName="numeric"
        />
        <StatTile
          icon={CalendarCheck}
          tone="primary"
          label={hasFilters ? 'Confirmed days in results' : 'Confirmed days (all time)'}
          value={String(totals.completedCount)}
          valueClassName="numeric"
        />
        <StatTile
          icon={Hourglass}
          tone="warning"
          label={hasFilters ? 'Pending rolls in results' : 'Pending rolls (all time)'}
          value={String(totals.pendingCount)}
          valueClassName="numeric"
        />
      </div>

      <div role="search" aria-label="Filter history" className="flex flex-col">
        <div className="grid grid-cols-1 gap-s-xs sm:grid-cols-2 lg:grid-cols-[1fr_220px_190px]">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <label htmlFor="history-search" className="sr-only">
              Search history
            </label>
            <Input
              id="history-search"
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
              placeholder="Search date, dice, amount or status…"
              leadingIcon={<Icon icon={Search} size="md" />}
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
              trailing={
                query ? (
                  <IconButton label="Clear search" size="icon-sm" onClick={() => handleQueryChange('')}>
                    <Icon icon={X} size="md" />
                  </IconButton>
                ) : undefined
              }
            />
          </div>
          <div>
            <label htmlFor="history-month" className="sr-only">
              Filter by month
            </label>
            <Select
              id="history-month"
              value={effectiveMonth}
              onChange={(event) => handleMonthChange(event.target.value)}
              options={[
                { value: 'all', label: 'All months' },
                ...monthOptions
                  .filter((value) => value !== 'all')
                  .map((value) => ({ value, label: formatMonthYear(value) })),
              ]}
            />
          </div>
          <div>
            <label htmlFor="history-status" className="sr-only">
              Filter by status
            </label>
            <Select
              id="history-status"
              value={status}
              onChange={(event) => handleStatusChange(event.target.value as StatusFilter)}
              options={[
                { value: 'all', label: 'All statuses' },
                { value: 'completed', label: 'Saved only' },
                { value: 'pending', label: 'Pending only' },
              ]}
            />
          </div>
        </div>
        {hasFilters ? (
          <div className="mt-s-xs flex flex-wrap items-center justify-between gap-s-2xs text-label text-muted">
            <span>
              Showing <span className="font-medium text-ink">{filtered.length}</span> of {allEntries.length} rolled days
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="-my-s-3xs inline-flex min-h-11 items-center rounded-full px-s-xs text-caption font-medium text-ink transition-[background-color,transform] duration-150 hover:bg-surface-2 active:scale-95"
            >
              Clear filters
            </button>
          </div>
        ) : null}
      </div>

      {allEntries.length === 0 ? (
        <EmptyState
          icon={Dices}
          title="No rolls yet"
          description="Your first roll will appear here. Roll today’s dice on the dashboard."
          className="rounded-card border border-dashed border-border bg-surface"
          action={
            <Link href="/dashboard" className={buttonClassName()}>
              Go to dashboard
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No matching days"
          description="Try a different search or clear the filters to see all history."
          className="rounded-card border border-dashed border-border bg-surface"
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-s-md">
          {groups.map((group) => (
            <section key={group.monthKey} aria-label={formatMonthYear(group.monthKey)}>
              <Card className="p-s-sm sm:p-s-md">
                <div className="flex flex-wrap items-baseline justify-between gap-x-s-xs gap-y-s-3xs">
                  <h2 className="text-body font-semibold tracking-tight text-ink">{formatMonthYear(group.monthKey)}</h2>
                  <p className="text-caption text-muted sm:text-end">
                    {group.count} {group.count === 1 ? 'roll' : 'rolls'} · {formatBDT(group.savedMinor)} saved
                  </p>
                </div>
                <ul className="mt-s-2xs divide-y divide-border">
                  {group.entries.map((entry) => {
                    return (
                      <HistoryRow
                        key={entry.roll.id}
                        entry={entry}
                        confirming={confirmingId === entry.roll.id}
                        confirmDisabled={Boolean(confirmingId) && confirmingId !== entry.roll.id}
                        onConfirm={() => void handleConfirm(entry)}
                        onEdit={() => openEdit(entry)}
                        onDelete={() => openDelete(entry)}
                        onAudit={() => openAudit(entry)}
                        hasAudit={auditedDates.has(entry.roll.rollDate)}
                      />
                    );
                  })}
                </ul>
              </Card>
            </section>
          ))}

          {visible < filtered.length ? (
            <div className="flex flex-col items-center gap-s-2xs pt-s-3xs">
              <Button variant="secondary" onClick={() => setVisible((count) => count + PAGE_SIZE)}>
                Show more
              </Button>
              <p className="text-caption text-muted">
                Showing {Math.min(visible, filtered.length)} of {filtered.length}
              </p>
            </div>
          ) : null}
        </div>
      )}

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
