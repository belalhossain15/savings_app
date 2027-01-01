'use client';

import Link from 'next/link';
import { ArrowRight, CalendarClock, CircleCheck, CircleDashed, CircleX, Hourglass } from '@/components/ui/icons';
import { DiceGlyph } from '@/components/dice/DiceGlyph';
import { CardTitle } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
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
        'flex min-w-0 flex-col items-center gap-s-3xs rounded-tile border px-0 py-s-xs text-center transition-colors',
        completed && 'border-transparent bg-primary text-on-primary shadow-[0_2px_0_0_var(--edge-primary)]',
        pending && 'border-dashed border-warning-strong bg-warning-soft',
        missed && 'border-dashed border-border-control',
        !completed && !pending && !missed && 'border-border bg-surface-2',
      )}
      title={`${relative ?? weekdayShort(point.date)} · ${label}`}
      aria-label={`${relative ?? weekdayShort(point.date)} ${day}: ${label}`}
    >
      <span
        className={cn(
          'text-micro font-extrabold uppercase tracking-[0.06em]',
          completed ? 'text-on-primary-muted' : pending ? 'text-warning-strong' : 'text-muted',
        )}
      >
        {relative === 'Today' ? 'Today' : weekdayShort(point.date)}
      </span>
      <span className={cn('text-input font-extrabold leading-none', completed ? 'text-on-primary' : 'text-ink')}>
        {day}
      </span>

      <span className="grid h-8 place-items-center">
        {roll ? (
          <DiceGlyph value={roll.diceResult} className="size-7" muted={pending} />
        ) : missed ? (
          <Icon icon={CircleX} size="sm" className="text-muted" />
        ) : (
          <Icon icon={CircleDashed} size="sm" className="text-muted" />
        )}
      </span>

      <span
        className={cn(
          'max-w-full break-words text-center text-micro font-extrabold leading-tight numeric',
          completed ? 'text-on-primary' : pending ? 'text-warning-strong' : 'text-muted',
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
    <section
      aria-labelledby="last7-heading"
      className={cn('flex h-full flex-col border-t border-border pt-s-md', className)}
    >
      <CardTitle
        id="last7-heading"
        icon={CalendarClock}
        title="Last 7 days"
        description="Saved, pending and missed days"
        tone="accent"
        action={
          <Link
            href="/history"
            className="inline-flex min-h-11 items-center gap-s-3xs rounded-full bg-surface-2 px-s-sm py-s-2xs text-caption font-bold text-ink-soft transition-colors hover:bg-surface-3 hover:text-ink"
          >
            History
            <Icon icon={ArrowRight} size="xs" className="rtl:rotate-180" />
          </Link>
        }
      />

      <ol className="mt-s-md grid flex-1 grid-cols-7 gap-s-2xs sm:gap-s-2xs">
        {points.map((point) => (
          <DayTile key={point.date} point={point} today={today} roll={rollByDate.get(point.date) ?? null} />
        ))}
      </ol>

      <div className="mt-s-sm flex flex-wrap items-center gap-x-s-sm gap-y-s-2xs border-t border-border pt-s-sm text-caption font-semibold text-muted">
        <span className="inline-flex items-center gap-s-2xs">
          <Icon icon={CircleCheck} size="xs" className="text-accent-strong" />
          {completedCount} saved
        </span>
        <span className="inline-flex items-center gap-s-2xs">
          <Icon icon={Hourglass} size="xs" className="text-warning-strong" />
          {pendingCount} pending
        </span>
      </div>
    </section>
  );
}
