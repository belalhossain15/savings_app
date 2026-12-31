'use client';

import { CalendarDays, Minus, TrendingDown, TrendingUp } from '@/components/ui/icons';
import { Badge } from '@/components/ui/Badge';
import { CardTitle } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatBDT } from '@/lib/savings/currency';
import { formatMonthYear } from '@/lib/savings/dates';
import type { SavingsStats } from '@/lib/savings/engine';
import { cn, percent } from '@/lib/utils';

/** Flat this-month progress: days saved vs days elapsed, and pace vs last month. */
export function MonthlyProgressCard({
  stats,
  today,
  className,
}: {
  stats: SavingsStats;
  today: string;
  className?: string;
}) {
  const monthKey = today.slice(0, 7);
  const pct = percent(stats.monthCompletedDays, stats.monthElapsedDays);
  const daysLeft = Math.max(0, stats.monthElapsedDays - stats.monthCompletedDays);
  const trend = stats.monthTrendPct;

  return (
    <section
      aria-labelledby="monthly-heading"
      className={cn('flex h-full flex-col border-t border-border pt-s-md', className)}
    >
      <CardTitle
        id="monthly-heading"
        icon={CalendarDays}
        title="This month"
        description={formatMonthYear(monthKey)}
        action={
          trend === null ? undefined : (
            <Badge tone={trend > 0 ? 'accent' : trend < 0 ? 'danger' : 'neutral'}>
              {trend > 0 ? (
                <Icon icon={TrendingUp} size="xs" />
              ) : trend < 0 ? (
                <Icon icon={TrendingDown} size="xs" />
              ) : (
                <Icon icon={Minus} size="xs" />
              )}
              {trend > 0 ? '+' : ''}
              {trend}%
            </Badge>
          )
        }
      />

      <div className="mt-s-md flex flex-1 flex-col justify-center">
        <div className="flex flex-wrap items-end justify-between gap-s-xs">
          <div className="min-w-0">
            <p className="text-label text-muted">Saved this month</p>
            <p className="mt-s-2xs break-words text-display-sm font-extrabold leading-[1.05] tracking-tight text-ink numeric">
              {formatBDT(stats.thisMonthMinor)}
            </p>
          </div>
          <p className="pb-s-3xs text-end text-label leading-snug text-muted">
            <span className="font-bold text-ink">{stats.monthCompletedDays}</span> of {stats.monthElapsedDays} days
            <br />
            saved so far
          </p>
        </div>

        <ProgressBar
          value={pct}
          tone="primary"
          size="md"
          label="Days saved this month"
          className="mt-s-sm"
        />
        <div className="mt-s-xs flex flex-wrap items-center justify-between gap-x-s-xs gap-y-s-3xs text-caption text-muted">
          <span>{pct}% of days elapsed</span>
          <span className="text-end">
            {daysLeft === 0
              ? 'Every day so far is saved'
              : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}
          </span>
        </div>
      </div>
    </section>
  );
}
