'use client';

import Link from 'next/link';
import { ArrowRight, CalendarClock, CircleCheck, CircleDashed, Hourglass, X } from 'lucide-react';
import { DiceGlyph } from '@/components/dice/DiceGlyph';
import { Card, CardTitle } from '@/components/ui/Card';
import { formatBDT, formatCompactBDT } from '@/lib/savings/currency';
import { partsOf, relativeDayLabel, weekdayShort } from '@/lib/savings/dates';
import type { DailyPoint } from '@/lib/savings/engine';
import type { DailyRoll } from '@/types/domain';
import { cn } from '@/lib/utils';

function DayTile({
  point,
  today,
  roll,
}: {
  point: DailyPoint;
  today: string;
  roll: DailyRoll | null;
}) {
  const { day } = partsOf(point.date);
  const relative = relativeDayLabel(point.date, today);
  const completed = point.state === 'completed';
  const pending = point.state === 'pending';
  const missed = point.state === 'missed';

  const label = completed
    ? `Saved ${formatBDT(point.totalMinor)}`
    : pending
      ? 'Rolled, not confirmed'
      : missed
        ? 'No saving recorded'
        : 'No roll yet';

  return (
    <li
      className={cn(
        'flex min-w-0 flex-col items-center gap-1 rounded-2xl border px-0 py-2.5 text-center',
        completed && 'border-transparent bg-accent-soft',
        pending && 'border-dashed border-warning/70 bg-warning-soft/70',
        missed && 'border-dashed border-border-strong/70',
        !completed && !pending && !missed && 'border-border',
      )}
      title={`${relative ?? weekdayShort(point.date)} · ${label}`}
      aria-label={`${relative ?? weekdayShort(point.date)} ${day}: ${label}`}
    >
      <span
        className={cn(
          'text-[10px] font-bold uppercase tracking-[0.06em]',
          completed ? 'text-accent-strong' : pending ? 'text-warning-strong' : 'text-muted',
        )}
      >
        {relative === 'Today' ? 'Today' : weekdayShort(point.date)}
      </span>
      <span className="text-[15px] font-extrabold leading-none text-ink">{day}</span>

      <span className="my-0.5 grid h-8 place-items-center">
        {roll ? (
          <DiceGlyph value={roll.diceResult} className="size-7" muted={pending} />
        ) : missed ? (
          <X className="size-4 text-muted" aria-hidden />
        ) : (
          <CircleDashed className="size-4 text-muted" aria-hidden />
        )}
      </span>

      <span
        className={cn(
          'max-w-full truncate text-[10px] font-bold leading-none sm:text-[11px]',
          completed ? 'text-accent-strong' : pending ? 'text-warning-strong' : 'text-muted',
        )}
      >
        {completed ? formatCompactBDT(point.totalMinor) : pending ? 'Pending' : missed ? 'Missed' : '—'}
      </span>
    </li>
  );
}

/** Last seven days as a compact strip. */
export function Last7DaysCard({
  points,
  rolls,
  today,
  className,
}: {
  points: DailyPoint[];
  rolls: DailyRoll[];
  today: string;
  className?: string;
}) {
  const rollByDate = new Map(rolls.map((roll) => [roll.rollDate, roll]));
  const completedCount = points.filter((point) => point.state === 'completed').length;
  const pendingCount = points.filter((point) => point.state === 'pending').length;

  return (
    <Card className={`flex h-full flex-col p-5 sm:p-6 ${className ?? ''}`}>
      <CardTitle
        icon={CalendarClock}
        title="Last 7 days"
        description="Your week at a glance"
        action={
          <Link
            href="/history"
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            History
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
      />

      <ol className="mt-5 grid flex-1 grid-cols-7 gap-1.5 sm:gap-2">
        {points.map((point) => (
          <DayTile key={point.date} point={point} today={today} roll={rollByDate.get(point.date) ?? null} />
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border pt-3.5 text-xs font-medium text-muted">
        <span className="inline-flex items-center gap-1.5">
          <CircleCheck className="size-3.5 text-accent-strong" aria-hidden />
          {completedCount} saved
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Hourglass className="size-3.5 text-warning-strong" aria-hidden />
          {pendingCount} pending
        </span>
      </div>
    </Card>
  );
}
