'use client';

import { useMemo, useState } from 'react';
import {
  Clock,
  History as HistoryIcon,
  ListChecks,
  Minus,
  Pencil,
  Search,
  SearchX,
  X,
} from '@/components/ui/icons';
import { Badge } from '@/components/ui/Badge';
import { Button, IconButton } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { Input } from '@/components/ui/Input';
import { isChallengeSavingLate } from '@/lib/challenge/engine';
import { formatBDT, minorToInput } from '@/lib/savings/currency';
import {
  formatDateFull,
  formatDateLong,
  formatDateMedium,
  formatDateShort,
  formatDateTime,
  monthName,
  partsOf,
  weekdayLong,
  weekdayShort,
} from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import type { ChallengeRound, ChallengeSaving } from '@/types/domain';

const PAGE_SIZE = 24;

function entryMatchesQuery(entry: ChallengeSaving, late: boolean, rawQuery: string): boolean {
  const tokens = rawQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = [
    String(entry.number),
    `#${entry.number}`,
    `number ${entry.number}`,
    minorToInput(entry.amountMinor),
    formatBDT(entry.amountMinor),
    entry.savedDate,
    formatDateFull(entry.savedDate),
    formatDateLong(entry.savedDate),
    formatDateMedium(entry.savedDate),
    formatDateShort(entry.savedDate),
    weekdayLong(entry.savedDate),
    weekdayShort(entry.savedDate),
    late ? 'late catch up missed' : 'on time not late',
    entry.source === 'import' ? 'imported' : 'saved confirmed online',
  ]
    .join(' ')
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

function HistoryRow({
  entry,
  late,
  editable,
  timeZone,
  onEdit,
  onDelete,
  onAudit,
}: {
  entry: ChallengeSaving;
  late: boolean;
  editable: boolean;
  timeZone: string;
  onEdit: () => void;
  onDelete: () => void;
  onAudit: () => void;
}) {
  const parts = partsOf(entry.savedDate);
  return (
    <li className="flex flex-col gap-s-xs py-s-sm last:pb-0 sm:flex-row sm:items-center sm:gap-s-sm">
      <div className="flex min-w-0 flex-1 items-center gap-s-xs">
        <div className="grid w-[52px] shrink-0 place-items-center rounded-tile bg-primary-soft py-s-2xs text-ink">
          <span className="text-micro font-medium uppercase leading-none tracking-[0.08em] text-ink-soft">
            {weekdayShort(entry.savedDate)}
          </span>
          <span className="mt-s-3xs text-heading-sm font-semibold leading-none tracking-tight">{parts.day}</span>
          <span className="mt-s-3xs text-micro font-medium leading-none text-ink-soft">
            {monthName(parts.month, true)}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-s-2xs gap-y-s-3xs">
            <p className="text-input font-extrabold tracking-tight text-ink numeric">
              {formatBDT(entry.amountMinor)}
            </p>
            <Badge tone="neutral">Number {entry.number}</Badge>
            {late ? (
              <Badge tone="warning">
                <Icon icon={Clock} size="xs" />
                Late
              </Badge>
            ) : null}
            {entry.source === 'import' ? <Badge tone="neutral">Imported</Badge> : null}
          </div>
          <p className="mt-s-3xs text-caption leading-snug text-muted">
            Saved {formatDateTime(entry.savedAt, timeZone)} · for {formatDateFull(entry.savedDate)}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-s-2xs ps-16 sm:justify-end sm:ps-0">
        {editable ? (
          <Button variant="soft" size="sm" onClick={onEdit}>
            <Icon icon={Pencil} size="sm" />
            Edit
          </Button>
        ) : null}
        <IconButton
          label={`Audit trail for ${formatBDT(entry.amountMinor)} saved for ${formatDateLong(entry.savedDate)}`}
          variant="secondary"
          size="icon-sm"
          onClick={onAudit}
        >
          <Icon icon={HistoryIcon} size="md" />
        </IconButton>
        {editable ? (
          <IconButton
            label={`Withdraw ${formatBDT(entry.amountMinor)} saved for ${formatDateLong(entry.savedDate)}`}
            variant="danger-soft"
            size="icon-sm"
            onClick={onDelete}
          >
            <Icon icon={Minus} size="md" />
          </IconButton>
        ) : null}
      </div>
    </li>
  );
}

/** Searchable list of one challenge round's active savings (newest day first). */
export function ChallengeHistoryCard({
  round,
  entries,
  editable,
  onEdit,
  onDelete,
  onAudit,
}: {
  round: ChallengeRound;
  entries: ChallengeSaving[];
  editable: boolean;
  onEdit: (saving: ChallengeSaving) => void;
  onDelete: (saving: ChallengeSaving) => void;
  onAudit: (savingId: string) => void;
}) {
  const timeZone = useSavingsStore((state) => state.profile?.timezone ?? 'Asia/Dhaka');
  const challengeAuditLogs = useSavingsStore((state) => state.challengeAuditLogs);
  const [query, setQuery] = useState('');
  const [visible, setVisible] = useState(PAGE_SIZE);

  const lateById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const entry of entries) {
      map.set(entry.id, isChallengeSavingLate(entry, challengeAuditLogs, timeZone));
    }
    return map;
  }, [entries, challengeAuditLogs, timeZone]);

  const filtered = useMemo(
    () => entries.filter((entry) => entryMatchesQuery(entry, lateById.get(entry.id) ?? false, query)),
    [entries, lateById, query],
  );

  const hasQuery = query.trim() !== '';

  function handleQueryChange(value: string): void {
    setQuery(value);
    setVisible(PAGE_SIZE);
  }

  const description = editable
    ? `Saved amounts since ${formatDateMedium(round.startDate)}, newest day first. Withdrawing removes an amount and frees its number to save again later; everything stays in the audit trail.`
    : `Read-only history for the round started ${formatDateMedium(round.startDate)}. Tap the history icon for an amount’s audit trail.`;

  return (
    <Card id="challenge-history" className="p-s-sm sm:p-s-md">
      <CardTitle
        icon={ListChecks}
        tone="primary"
        title="Savings in this challenge"
        description={description}
        action={
          <Badge tone={editable ? 'primary' : 'outline'}>
            {entries.length} {entries.length === 1 ? 'saving' : 'savings'}
          </Badge>
        }
      />

      {entries.length > 0 ? (
        <div className="mt-s-sm">
          <label htmlFor="challenge-history-search" className="sr-only">
            Search challenge savings
          </label>
          <Input
            id="challenge-history-search"
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder="Search amount, number, date or “late”…"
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
          {hasQuery ? (
            <div className="mt-s-xs flex flex-wrap items-center justify-between gap-s-2xs text-label text-muted">
              <span>
                Showing <span className="font-semibold text-ink">{filtered.length}</span> of {entries.length} savings
              </span>
              <button
                type="button"
                onClick={() => handleQueryChange('')}
                className="-my-s-3xs inline-flex min-h-11 items-center rounded-full px-s-xs text-caption font-semibold text-ink transition-colors hover:bg-surface-2"
              >
                Clear search
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {entries.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No amounts saved yet"
          description="Your first saving will appear here with its date, late marker and audit history."
          className="py-s-lg"
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No matching savings"
          description="Try a different amount, number, date or clear the search to see every saving in this round."
          action={
            <Button variant="secondary" onClick={() => handleQueryChange('')}>
              Clear search
            </Button>
          }
          className="py-s-lg"
        />
      ) : (
        <>
          <ul className="mt-s-sm divide-y divide-border">
            {filtered.slice(0, visible).map((entry) => (
              <HistoryRow
                key={entry.id}
                entry={entry}
                late={lateById.get(entry.id) ?? false}
                editable={editable}
                timeZone={timeZone}
                onEdit={() => onEdit(entry)}
                onDelete={() => onDelete(entry)}
                onAudit={() => onAudit(entry.id)}
              />
            ))}
          </ul>

          {visible < filtered.length ? (
            <div className="mt-s-md flex flex-col items-center gap-s-2xs border-t border-border pt-s-sm">
              <Button variant="secondary" onClick={() => setVisible((count) => count + PAGE_SIZE)}>
                Show more
              </Button>
              <p className="text-caption text-muted">
                Showing {Math.min(visible, filtered.length)} of {filtered.length}
              </p>
            </div>
          ) : null}
        </>
      )}
    </Card>
  );
}
