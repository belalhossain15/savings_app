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
    <div className={cn('rounded-[20px] px-s-xs py-s-xs sm:px-s-sm', TILE_TONES[tone])}>
      <p className="flex items-start gap-s-2xs break-words text-[11.5px] font-bold leading-snug">
        <Icon className="mt-0.5 size-3.5 shrink-0" strokeWidth={2.6} aria-hidden />
        {label}
      </p>
      <p className="mt-s-2xs break-words text-[17px] font-extrabold leading-[1.05] tracking-tight">{value}</p>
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
    <Card className={`flex h-full flex-col p-s-md sm:p-s-md ${className ?? ''}`}>
      <CardTitle
        icon={PiggyBank}
        title="Total saved"
        description={`Since ${formatDateMedium(startDate)}`}
        tone="primary"
        action={
          <Link
            href="/statistics"
            className="inline-flex min-h-11 items-center gap-s-3xs rounded-full bg-surface-2 px-s-sm py-s-2xs text-xs font-bold text-ink-soft transition-colors hover:bg-surface-3 hover:text-ink"
          >
            Stats
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        }
      />

      <div className="mt-s-md flex flex-1 items-center justify-between gap-s-xs">
        <div className="min-w-0">
          <AnimatedNumber
            value={stats.totalMinor}
            format={(value) => formatBDT(Math.round(value))}
            className="block break-words text-[40px] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[48px]"
          />
          <p className="mt-s-xs text-[13px] leading-relaxed text-muted">
            {stats.completedDays === 0
              ? 'Confirm your first saving to see it grow.'
              : `Across ${stats.completedDays} saved ${stats.completedDays === 1 ? 'day' : 'days'}.`}
          </p>
        </div>
        <Coin3D size={58} />
      </div>

      <div className="mt-s-md grid grid-cols-3 gap-s-2xs sm:gap-s-xs">
        <MiniStat
          icon={Flame}
          label="Streak"
          value={`${stats.currentStreak} ${stats.currentStreak === 1 ? 'day' : 'days'}`}
          tone="warning"
        />
        <MiniStat
          icon={Trophy}
          label="Best"
          value={`${stats.bestStreak} ${stats.bestStreak === 1 ? 'day' : 'days'}`}
          tone="primary"
        />
        <MiniStat
          icon={CircleCheck}
          label="Saved"
          value={`${stats.completedDays} ${stats.completedDays === 1 ? 'day' : 'days'}`}
          tone="accent"
        />
      </div>
    </Card>
  );
}
