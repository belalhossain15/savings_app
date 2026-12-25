'use client';

import Link from 'next/link';
import { ArrowUpRight, CircleCheck, Flame, PiggyBank, Trophy } from 'lucide-react';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { Card, CardTitle, TILE_TONES, type TileTone } from '@/components/ui/Card';
import { Coin3D } from '@/components/ui/Coin3D';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateMedium } from '@/lib/savings/dates';
import type { SavingsStats } from '@/lib/savings/engine';
import { cn } from '@/lib/utils';

function MiniStat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Flame;
  label: string;
  value: string;
  tone: TileTone;
}) {
  return (
    <div className={cn('rounded-2xl px-3.5 py-3', TILE_TONES[tone])}>
      <p className="flex items-center gap-1.5 text-[11.5px] font-semibold opacity-85">
        <Icon className="size-3.5 shrink-0" aria-hidden />
        {label}
      </p>
      <p className="mt-1.5 truncate text-lg font-extrabold leading-none tracking-tight">{value}</p>
    </div>
  );
}

/** Headline total + streak stats. Only confirmed savings are included. */
export function TotalsCard({
  stats,
  startDate,
  className,
}: {
  stats: SavingsStats;
  startDate: string;
  className?: string;
}) {
  return (
    <Card className={`flex h-full flex-col p-5 sm:p-6 ${className ?? ''}`}>
      <CardTitle
        icon={PiggyBank}
        title="Total saved"
        description={`Since ${formatDateMedium(startDate)}`}
        action={
          <Link
            href="/statistics"
            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            Stats
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        }
      />

      <div className="mt-5 flex flex-1 items-center justify-between gap-3">
        <div className="min-w-0">
          <AnimatedNumber
            value={stats.totalMinor}
            format={(value) => formatBDT(Math.round(value))}
            className="block text-[38px] font-extrabold leading-none tracking-tight text-ink sm:text-[46px]"
          />
          <p className="mt-2.5 text-[13px] leading-relaxed text-muted">
            {stats.completedDays === 0
              ? 'Confirm your first saving to see it grow.'
              : `Across ${stats.completedDays} saved ${stats.completedDays === 1 ? 'day' : 'days'}.`}
          </p>
        </div>
        <Coin3D size={58} />
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
        <MiniStat
          icon={Flame}
          label="Streak"
          value={`${stats.currentStreak} ${stats.currentStreak === 1 ? 'day' : 'days'}`}
          tone="warning"
        />
        <MiniStat icon={Trophy} label="Best" value={`${stats.bestStreak} days`} tone="primary" />
        <MiniStat icon={CircleCheck} label="Saved" value={`${stats.completedDays} days`} tone="accent" />
      </div>
    </Card>
  );
}
