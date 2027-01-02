'use client';

import { useState } from 'react';
import { CalendarClock, Clock } from '@/components/ui/icons';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { formatDateMedium, weekdayLong, type DateKey } from '@/lib/savings/dates';

const INITIAL_VISIBLE = 5;

/**
 * Missed days since the active challenge started (dates without a saving).
 * Any of them can receive one or more late savings; future dates never appear.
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
        description="Days since you started with no saving yet. Add one or more late savings to any of them."
        action={
          <Badge tone="warning">
            {missedDates.length} missed {missedDates.length === 1 ? 'day' : 'days'}
          </Badge>
        }
      />

      <ul className="mt-s-sm divide-y divide-border">
        {visible.map((date) => (
          <li
            key={date}
            className="flex flex-col gap-s-xs py-s-sm last:pb-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-center gap-s-xs">
              <span className="grid size-9 shrink-0 place-items-center rounded-tile bg-warning-soft text-warning-strong">
                <Icon icon={Clock} size="md" />
              </span>
              <div className="min-w-0">
                <p className="text-body font-bold leading-tight text-ink">{formatDateMedium(date)}</p>
                <p className="mt-s-2xs text-caption text-muted">{weekdayLong(date)} · will be marked as late</p>
              </div>
            </div>
            <Button
              variant="soft"
              size="sm"
              className="self-start sm:self-auto"
              disabled={remainingCount === 0}
              onClick={() => onPickDate(date)}
            >
              <Icon icon={CalendarClock} size="xs" />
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
        <p className="mt-s-xs text-caption leading-relaxed text-muted">
          All 365 amounts are already saved in this challenge.
        </p>
      ) : !showAll && hiddenCount > 0 ? (
        <p className="mt-s-2xs text-start text-caption text-muted">
          {hiddenCount} more missed {hiddenCount === 1 ? 'day' : 'days'} hidden
        </p>
      ) : null}
    </Card>
  );
}
