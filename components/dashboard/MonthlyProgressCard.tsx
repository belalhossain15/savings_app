'use client';

import { CalendarDays, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card, CardTitle } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatBDT } from '@/lib/savings/currency';
import { formatMonthYear } from '@/lib/savings/dates';
import type { SavingsStats } from '@/lib/savings/engine';
import { percent } from '@/lib/utils';

/** This month's progress: days saved vs days elapsed, and pace vs last month. */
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
    <Card className={`flex h-full flex-col p-5 sm:p-6 ${className ?? ''}`}>
      <CardTitle
        icon={CalendarDays}
        title="This month"
        description={formatMonthYear(monthKey)}
        action={
          trend === null ? undefined : (
            <Badge tone={trend > 0 ? 'accent' : trend < 0 ? 'danger' : 'neutral'}>
              {trend > 0 ? (
                <TrendingUp className="size-3" aria-hidden />
              ) : trend < 0 ? (
                <TrendingDown className="size-3" aria-hidden />
              ) : (
                <Minus className="size-3" aria-hidden />
              )}
              {trend > 0 ? '+' : ''}
              {trend}%
            </Badge>
          )
        }
      />

      <div className="mt-5 flex flex-1 flex-col justify-center">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] text-muted">Saved this month</p>
            <p className="mt-1.5 break-words text-[32px] font-extrabold leading-[1.05] tracking-tight text-ink">
              {formatBDT(stats.thisMonthMinor)}
            </p>
          </div>
          <p className="pb-1 text-end text-[13px] leading-snug text-muted">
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
          className="mt-4"
        />
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted">
          <span>{pct}% of days elapsed</span>
          <span className="text-end">
            {daysLeft === 0
              ? 'Every day so far is saved'
              : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}
          </span>
        </div>
      </div>
    </Card>
  );
}
