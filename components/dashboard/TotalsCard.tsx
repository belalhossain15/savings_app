'use client';

import Link from 'next/link';
import { ArrowRight, CircleCheck, Flame, PiggyBank, Trophy, type LucideIcon } from '@/components/ui/icons';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { CardTitle, type TileTone } from '@/components/ui/Card';
import { Coin3D } from '@/components/ui/Coin3D';
import { Icon } from '@/components/ui/Icon';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateMedium } from '@/lib/savings/dates';
import type { SavingsStats } from '@/lib/savings/engine';
import { cn } from '@/lib/utils';

const MINI_STAT_ICON_TONE: Record<TileTone, string> = {
  primary: 'text-primary-ink',
  accent: 'text-accent-strong',
  warning: 'text-warning-strong',
  danger: 'text-danger-strong',
  neutral: 'text-ink-soft',
};

function MiniStat({
  icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: TileTone;
}) {
  return (
    <div className="min-w-0">
      <p className="flex items-start gap-s-2xs break-words text-micro font-bold leading-snug text-muted">
        <Icon icon={icon} size="xs" className={cn('mt-0.5', MINI_STAT_ICON_TONE[tone])} />
        {label}
      </p>
      <p className="mt-s-2xs break-words text-title font-extrabold leading-[1.05] tracking-tight text-ink numeric">{value}</p>
    </div>
  );
}

/** Flat headline total + streak stats. Only confirmed savings are included. */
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
    <section
      aria-labelledby="totals-heading"
      className={cn('flex h-full flex-col border-t border-border pt-s-md', className)}
    >
      <CardTitle
        id="totals-heading"
        icon={PiggyBank}
        title="Total saved"
        description={`Since ${formatDateMedium(startDate)}`}
        tone="primary"
        action={
          <Link
            href="/statistics"
            className="inline-flex min-h-11 items-center gap-s-3xs rounded-full bg-surface-2 px-s-sm py-s-2xs text-caption font-bold text-ink-soft transition-colors hover:bg-surface-3 hover:text-ink"
          >
            Stats
            <Icon icon={ArrowRight} size="xs" className="rtl:rotate-180" />
          </Link>
        }
      />

      <div className="mt-s-md flex flex-1 items-center justify-between gap-s-xs">
        <div className="min-w-0">
          <AnimatedNumber
            value={stats.totalMinor}
            format={(value) => formatBDT(Math.round(value))}
            className="block break-words text-display font-extrabold tracking-[-0.035em] text-ink numeric sm:text-display-lg"
          />
          <p className="mt-s-xs text-label leading-relaxed text-muted">
            {stats.completedDays === 0
              ? 'Confirm your first saving to see it grow.'
              : `Across ${stats.completedDays} saved ${stats.completedDays === 1 ? 'day' : 'days'}.`}
          </p>
        </div>
        <Coin3D size={58} />
      </div>

      <div className="mt-s-md grid grid-cols-3 gap-s-xs border-t border-border pt-s-xs">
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
    </section>
  );
}
