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
    <Card className="p-s-sm sm:p-s-md">
      <CardTitle
        icon={CalendarClock}
        tone="warning"
        title="Catch up a missed day"
        description="Days since you started with no saving yet. Each date takes one amount and is marked late."
        action={
          <Badge tone="warning">
            {missedDates.length} missed {missedDates.length === 1 ? 'day' : 'days'}
          </Badge>
        }
      />

      <ul className="mt-s-sm flex flex-col gap-s-2xs">
        {visible.map((date) => (
          <li
            key={date}
            className="flex flex-col gap-s-xs rounded-2xl bg-surface-2 px-s-sm py-s-xs sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-center gap-s-xs">
              <span className="grid size-9 shrink-0 place-items-center rounded-[13px] bg-warning-soft text-warning-strong">
                <Clock className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight text-ink">{formatDateMedium(date)}</p>
                <p className="mt-s-2xs text-xs text-muted">{weekdayLong(date)} · will be marked as late</p>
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
        <div className="mt-s-xs flex justify-center">
          <Button variant="ghost" size="sm" onClick={() => setShowAll((value) => !value)}>
            {showAll ? 'Show fewer missed days' : `Show all ${missedDates.length} missed days`}
          </Button>
        </div>
      ) : null}

      {remainingCount === 0 ? (
        <p className="mt-s-xs text-xs leading-relaxed text-muted">
          All 365 amounts are already saved in this challenge.
        </p>
      ) : !showAll && hiddenCount > 0 ? (
        <p className="mt-s-2xs text-start text-xs text-muted">
          {hiddenCount} more missed {hiddenCount === 1 ? 'day' : 'days'} hidden
        </p>
      ) : null}
    </Card>
  );
}
