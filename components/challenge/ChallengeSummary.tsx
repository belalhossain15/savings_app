'use client';

import type { ReactNode } from 'react';
import { CalendarClock, Check, ListChecks, RotateCcw, Target } from 'lucide-react';
import { Button, onDarkSurfaceClass } from '@/components/ui/Button';
import type { ChallengeProgress } from '@/lib/challenge/engine';
import { CHALLENGE_365_TOTAL_MINOR } from '@/lib/config';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateMedium, toDateKey } from '@/lib/savings/dates';
import type { ChallengeRound } from '@/types/domain';
import { cn } from '@/lib/utils';

function ProgressRing({ percent, count }: { percent: number; count: number }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference * (1 - clamped / 100);
  return (
    <div className="relative mx-auto grid size-[168px] shrink-0 place-items-center sm:size-[184px]">
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 size-full -rotate-90"
        role="img"
        aria-label={`${count} of 365 amounts saved, ${percent}%`}
      >
        <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--ink-card-border-strong)" strokeWidth="9" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
        />
      </svg>
      <div className="relative text-center">
        <p className="text-[34px] font-extrabold leading-none tracking-tight text-on-ink-card tabular-nums">{percent}%</p>
        <p className="mt-1.5 text-xs font-semibold text-on-ink-card-muted tabular-nums">{count} of 365</p>
      </div>
    </div>
  );
}

function StatusPill({
  label,
  tone = 'muted',
}: {
  label: string;
  tone?: 'muted' | 'active' | 'complete';
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em]',
        tone === 'complete' && 'bg-primary text-on-primary',
        tone === 'active' && 'bg-ink-card-fill text-on-ink-card-accent',
        tone === 'muted' && 'bg-ink-card-fill text-on-ink-card-muted',
      )}
    >
      {tone === 'active' ? <span className="size-1.5 rounded-full bg-primary" aria-hidden /> : null}
      {label}
    </span>
  );
}

function HeroStat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl bg-ink-card-fill-subtle px-3.5 py-3">
      <dt className="text-[11px] font-bold uppercase tracking-[0.07em] text-on-ink-card-muted">{label}</dt>
      <dd className="mt-1.5 break-words text-[19px] font-extrabold leading-[1.05] tracking-tight text-on-ink-card tabular-nums sm:text-[22px]">
        {value}
      </dd>
      <dd className="mt-1.5 break-words text-[11px] leading-snug text-on-ink-card-muted">{hint}</dd>
    </div>
  );
}

export interface ChallengeSummaryProps {
  round: ChallengeRound | null;
  progress: ChallengeProgress | null;
  currentRound: ChallengeRound | null;
  timeZone: string;
  today: string;
  onAddToday: () => void;
  onCatchUp: () => void;
  onStartNew: () => void;
  onBackToCurrent: () => void;
}

/**
 * Hero panel for the 365-Day Challenge: the round's progress ring, headline
 * state, the main next action and key totals. Never includes dice-game data.
 */
export function ChallengeSummary({
  round,
  progress,
  currentRound,
  timeZone,
  today,
  onAddToday,
  onCatchUp,
  onStartNew,
  onBackToCurrent,
}: ChallengeSummaryProps) {
  const activeCount = progress?.activeCount ?? 0;
  const totalCount = progress?.totalCount ?? 365;
  const savedMinor = progress?.savedMinor ?? 0;
  const totalMinor = progress?.totalMinor ?? CHALLENGE_365_TOTAL_MINOR;
  const remainingMinor = progress?.remainingMinor ?? CHALLENGE_365_TOTAL_MINOR;
  const remainingCount = Math.max(0, totalCount - activeCount);
  const currentStreak = progress?.currentStreak ?? 0;
  const bestStreak = progress?.bestStreak ?? 0;
  // Floor so 364 of 365 reads 99%, never 100% before the challenge is complete.
  const percent = activeCount >= totalCount ? 100 : Math.floor((activeCount / totalCount) * 100);
  const missedCount = progress?.missedDates.length ?? 0;
  const isCurrent = round !== null && currentRound !== null && round.id === currentRound.id;

  let statusPill: { label: string; tone: 'muted' | 'active' | 'complete' } = { label: 'Not started', tone: 'muted' };
  let heading = `Save ${formatBDT(totalMinor)} in 365 days.`;
  let body =
    'Pick any amount from ৳1 to ৳365 each day, in any order, and strike it off once you’ve saved it. This tracker is completely separate from your dice game.';
  let note = 'One saving per calendar day. The challenge starts when you confirm your first amount for today.';
  let actions: ReactNode;

  if (!round) {
    actions = (
      <Button size="lg" className="w-full sm:w-auto" onClick={onStartNew}>
        <Target className="size-5" aria-hidden />
        Start the challenge
      </Button>
    );
  } else if (!isCurrent) {
    statusPill = { label: 'Read-only round', tone: 'muted' };
    heading = round.status === 'completed' ? 'Completed challenge.' : 'Past challenge.';
    body = `You saved ${formatBDT(savedMinor)} across ${activeCount} of 365 amounts in this round. It is kept as read-only history — your current challenge is tracked separately.`;
    note = 'Past rounds can’t be edited. Open the current round to keep saving.';
    actions = currentRound ? (
      <Button variant="on-dark" size="lg" className="w-full font-bold sm:w-auto" onClick={onBackToCurrent}>
        <RotateCcw className="size-4" aria-hidden />
        Back to current challenge
      </Button>
    ) : null;
  } else if (round.status === 'completed') {
    statusPill = { label: 'Completed', tone: 'complete' };
    const completedDate = round.completedAt ? toDateKey(new Date(round.completedAt), timeZone) : today;
    heading = 'Challenge complete!';
    body = `All 365 amounts saved — ${formatBDT(savedMinor)}. You finished on ${formatDateMedium(completedDate)}.`;
    note = 'Your completed round stays in history as read-only. Start a new challenge whenever you’re ready.';
    actions = (
      <Button size="lg" className="w-full sm:w-auto" onClick={onStartNew}>
        <RotateCcw className="size-5" aria-hidden />
        Start a new challenge
      </Button>
    );
  } else if (!progress?.todayEntry) {
    statusPill = { label: 'Active', tone: 'active' };
    heading = "Today’s ৳1–৳365 is waiting.";
    body = 'Pick any unsaved amount, set the money aside, then confirm it for today. Every amount from ৳1 to ৳365 gets used exactly once.';
    note = `Started ${formatDateMedium(round.startDate)} · ${formatBDT(remainingMinor)} to go.`;
    actions = (
      <>
        <Button size="lg" className="w-full sm:w-auto" onClick={onAddToday}>
          <Check className="size-5" strokeWidth={3} aria-hidden />
          I’ve Saved It
        </Button>
        {missedCount > 0 ? (
          <Button
            variant="on-dark"
            size="lg"
            className="w-full font-bold sm:w-auto"
            onClick={onCatchUp}
          >
            <CalendarClock className="size-[18px]" aria-hidden />
            Catch up {missedCount} missed {missedCount === 1 ? 'day' : 'days'}
          </Button>
        ) : null}
      </>
    );
  } else if (missedCount > 0) {
    statusPill = { label: 'Active', tone: 'active' };
    heading = 'Today’s saving is done!';
    body = `You saved ${formatBDT(progress.todayEntry.amountMinor)} for today. You still have ${missedCount} missed ${missedCount === 1 ? 'day' : 'days'} to catch up late.`;
    note = 'Late catch-ups count for the day you pick and are marked late. One saving per calendar day.';
    actions = (
      <Button size="lg" className="w-full sm:w-auto" onClick={onCatchUp}>
        <CalendarClock className="size-5" aria-hidden />
        Catch up a missed day
      </Button>
    );
  } else {
    statusPill = { label: 'Active', tone: 'active' };
    heading = 'Today’s saving is done!';
    body = `You saved ${formatBDT(progress.todayEntry.amountMinor)} for today. A fresh amount unlocks tomorrow.`;
    note = `Started ${formatDateMedium(round.startDate)} · ${formatBDT(remainingMinor)} to go.`;
    actions = (
      <a
        href="#challenge-history"
        className={cn(
          'inline-flex h-[54px] w-full items-center justify-center gap-2 rounded-full px-6 text-[15px] font-bold transition-colors sm:w-auto',
          onDarkSurfaceClass,
        )}
      >
        <ListChecks className="size-[18px]" aria-hidden />
        See all savings
      </a>
    );
  }

  return (
    <section aria-labelledby="challenge-hero-heading" className="dice-hero p-5 sm:p-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        <div className="order-2 min-w-0 flex-1 lg:order-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ink-card-fill px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-ink-card-accent">
              <Target className="size-3.5" strokeWidth={2.6} aria-hidden />
              365-Day Challenge
            </span>
            <StatusPill label={statusPill.label} tone={statusPill.tone} />
          </div>

          <h2
            id="challenge-hero-heading"
            className="mt-3.5 break-words text-balance text-[27px] font-extrabold leading-[1.08] tracking-[-0.03em] text-on-ink-card sm:text-[36px]"
          >
            {heading}
          </h2>
          <p className="mt-2.5 max-w-lg break-words text-sm leading-relaxed text-on-ink-card-muted sm:text-[15px]">{body}</p>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">{actions}</div>
          <p className="mt-3 break-words text-xs leading-relaxed text-on-ink-card-muted">{note}</p>
        </div>

        <div className="order-1 lg:order-2">
          <ProgressRing percent={percent} count={activeCount} />
        </div>
      </div>

      <dl className="mt-7 grid grid-cols-2 gap-2.5 border-t border-ink-card-border pt-5 sm:grid-cols-4 sm:gap-3">
        <HeroStat
          label="Saved"
          value={formatBDT(savedMinor)}
          hint={`of ${formatBDT(totalMinor)}`}
        />
        <HeroStat
          label="Remaining"
          value={formatBDT(remainingMinor)}
          hint={`${remainingCount} ${remainingCount === 1 ? 'amount' : 'amounts'} left`}
        />
        <HeroStat
          label="Current streak"
          value={`${currentStreak} ${currentStreak === 1 ? 'day' : 'days'}`}
          hint="Consecutive saved days"
        />
        <HeroStat
          label="Best streak"
          value={`${bestStreak} ${bestStreak === 1 ? 'day' : 'days'}`}
          hint={round ? `Started ${formatDateMedium(round.startDate)}` : 'Your longest run'}
        />
      </dl>
    </section>
  );
}
