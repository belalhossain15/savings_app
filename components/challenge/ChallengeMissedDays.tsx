'use client';

import { useState } from 'react';
import { CalendarClock, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { formatDateMedium, weekdayLong, type DateKey } from '@/lib/savings/dates';

const INITIAL_VISIBLE = 5;

/**
 * Missed days since the active challenge started. Each can be filled late —
 * one saving per calendar day, so only dates without a saving are listed.
 */
export function ChallengeMissedDays({
  missedDates,
  remainingCount,
  onPickDate,
}: {
  missedDates: DateKey[];
  remainingCount: number;
  onPickDate: (date: DateKey) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  if (missedDates.length === 0) return null;

  const visible = showAll ? missedDates : missedDates.slice(0, INITIAL_VISIBLE);
  const hiddenCount = missedDates.length - visible.length;

  return (
    <Card className="p-4 sm:p-5">
      <CardTitle
        icon={CalendarClock}
        tone="warning"
        title="Catch up a missed day"
        description="These days since you started have no saving yet. Fill them late — each date takes one amount."
        action={
          <Badge tone="warning">
            {missedDates.length} missed {missedDates.length === 1 ? 'day' : 'days'}
          </Badge>
        }
      />

      <ul className="mt-4 flex flex-col gap-2">
        {visible.map((date) => (
          <li
            key={date}
            className="flex flex-col gap-2.5 rounded-2xl bg-surface-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-[13px] bg-warning-soft text-warning-strong">
                <Clock className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight text-ink">{formatDateMedium(date)}</p>
                <p className="mt-0.5 text-xs text-muted">{weekdayLong(date)} · will be marked as late</p>
              </div>
            </div>
            <Button
              variant="soft"
              size="sm"
              className="self-start sm:self-auto"
              disabled={remainingCount === 0}
              onClick={() => onPickDate(date)}
            >
              <CalendarClock className="size-3.5" aria-hidden />
              Fill late
            </Button>
          </li>
        ))}
      </ul>

      {missedDates.length > INITIAL_VISIBLE ? (
        <div className="mt-3 flex justify-center">
          <Button variant="ghost" size="sm" onClick={() => setShowAll((value) => !value)}>
            {showAll ? 'Show fewer missed days' : `Show all ${missedDates.length} missed days`}
          </Button>
        </div>
      ) : null}

      {remainingCount === 0 ? (
        <p className="mt-3 text-xs leading-relaxed text-muted">
          All 365 amounts are already saved in this challenge, so there is nothing left to add.
        </p>
      ) : !showAll && hiddenCount > 0 ? (
        <p className="mt-2 text-center text-xs text-muted">
          {hiddenCount} more missed {hiddenCount === 1 ? 'day' : 'days'} hidden
        </p>
      ) : null}
    </Card>
  );
}
