'use client';

import type { ReactNode } from 'react';
import { CalendarClock, Check, ListChecks, RotateCcw, Target } from '@/components/ui/icons';
import { Button } from '@/components/ui/Button';
import { buttonClassName } from '@/components/ui/button-styles';
import { Icon } from '@/components/ui/Icon';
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
        <p className="text-heading-xl font-extrabold leading-none tracking-tight text-on-ink-card numeric">{percent}%</p>
        <p className="mt-s-2xs text-caption font-semibold text-on-ink-card-muted numeric">{count} of 365</p>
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
        'inline-flex items-center gap-s-2xs rounded-full px-s-xs py-s-2xs text-micro font-extrabold uppercase tracking-[0.08em]',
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
    <div className="min-w-0">
      <dt className="text-micro font-bold uppercase tracking-[0.07em] text-on-ink-card-muted">{label}</dt>
      <dd className="mt-s-2xs break-words text-heading-sm font-extrabold tracking-tight text-on-ink-card numeric sm:text-heading">
        {value}
      </dd>
      <dd className="mt-s-2xs break-words text-micro leading-snug text-on-ink-card-muted">{hint}</dd>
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
  const todayEntries = progress?.todayEntries ?? [];
  const todayCount = todayEntries.length;
  const todaySavedMinor = progress?.todaySavedMinor ?? 0;
  const isCurrent = round !== null && currentRound !== null && round.id === currentRound.id;

  let statusPill: { label: string; tone: 'muted' | 'active' | 'complete' } = { label: 'Not started', tone: 'muted' };
  let heading = `Save ${formatBDT(totalMinor)} in 365 days.`;
  let body = 'Pick any amount ৳1–৳365 in any order and strike it off once saved. As many savings a day as you like. Separate from your dice game.';
  let note = 'No one-a-day limit. Your first confirmed amount for today starts the challenge.';
  let actions: ReactNode;

  if (!round) {
    actions = (
      <Button size="lg" className="w-full sm:w-auto" onClick={onStartNew}>
        <Icon icon={Target} size="sm" />
        Start the challenge
      </Button>
    );
  } else if (!isCurrent) {
    statusPill = { label: 'Read-only round', tone: 'muted' };
    heading = round.status === 'completed' ? 'Challenge completed' : 'Past challenge';
    body = `${formatBDT(savedMinor)} saved across ${activeCount} of 365 amounts. This round is read-only history.`;
    note = 'Past rounds can’t be edited. Open the current round to keep saving.';
    actions = currentRound ? (
      <Button variant="on-dark" size="lg" className="w-full font-bold sm:w-auto" onClick={onBackToCurrent}>
        <Icon icon={RotateCcw} size="sm" />
        Back to current challenge
      </Button>
    ) : null;
  } else if (round.status === 'completed') {
    statusPill = { label: 'Completed', tone: 'complete' };
    const completedDate = round.completedAt ? toDateKey(new Date(round.completedAt), timeZone) : today;
    heading = 'Challenge complete!';
    body = `All 365 amounts saved — ${formatBDT(savedMinor)}. Finished on ${formatDateMedium(completedDate)}.`;
    note = 'Completed round is kept as history. You can still withdraw an amount or start a new challenge.';
    actions = (
      <>
        <Button size="lg" className="w-full sm:w-auto" onClick={onStartNew}>
          <Icon icon={RotateCcw} size="sm" />
          Start a new challenge
        </Button>
        <a
          href="#challenge-history"
          className={buttonClassName({ variant: 'on-dark', size: 'lg', className: 'w-full font-bold sm:w-auto' })}
        >
          <Icon icon={ListChecks} size="sm" />
          See all savings
        </a>
      </>
    );
  } else if (todayCount === 0) {
    statusPill = { label: 'Active', tone: 'active' };
    heading = 'Save today’s amount.';
    body = 'Pick any unsaved amount, set the money aside, then confirm it. Save as many times as you like each day — each amount ৳1–৳365 is used once.';
    note = `Started ${formatDateMedium(round.startDate)} · ${formatBDT(remainingMinor)} to go.`;
    actions = (
      <>
        <Button size="lg" className="w-full sm:w-auto" onClick={onAddToday}>
          <Icon icon={Check} size="sm" />
          Add a saving
        </Button>
        {missedCount > 0 ? (
          <Button
            variant="on-dark"
            size="lg"
            className="w-full font-bold sm:w-auto"
            onClick={onCatchUp}
          >
            <Icon icon={CalendarClock} size="sm" />
            Catch up {missedCount} missed {missedCount === 1 ? 'day' : 'days'}
          </Button>
        ) : null}
      </>
    );
  } else {
    statusPill = { label: 'Active', tone: 'active' };
    heading = 'Today’s savings are logged!';
    body = `You saved ${formatBDT(todaySavedMinor)} today across ${todayCount} ${todayCount === 1 ? 'saving' : 'savings'}.${
      missedCount > 0
        ? ` ${missedCount} missed ${missedCount === 1 ? 'day is' : 'days are'} still open to catch up.`
        : ' Add more whenever you like — there is no one-a-day limit.'
    }`;
    note = `Started ${formatDateMedium(round.startDate)} · ${formatBDT(remainingMinor)} to go. Withdraw a saving any time to free that amount for later.`;
    actions = (
      <>
        <Button size="lg" className="w-full sm:w-auto" onClick={onAddToday}>
          <Icon icon={Check} size="sm" />
          Save more
        </Button>
        {missedCount > 0 ? (
          <Button
            variant="on-dark"
            size="lg"
            className="w-full font-bold sm:w-auto"
            onClick={onCatchUp}
          >
            <Icon icon={CalendarClock} size="sm" />
            Catch up {missedCount === 1 ? 'a missed day' : `${missedCount} missed days`}
          </Button>
        ) : (
          <a
            href="#challenge-history"
            className={buttonClassName({ variant: 'on-dark', size: 'lg', className: 'w-full font-bold sm:w-auto' })}
          >
            <Icon icon={ListChecks} size="sm" />
            See all savings
          </a>
        )}
      </>
    );
  }

  return (
    <section aria-labelledby="challenge-hero-heading" className="dice-hero p-s-md sm:p-s-lg">
      <div className="flex flex-col gap-s-md lg:flex-row lg:items-center lg:justify-between lg:gap-s-xl">
        <div className="order-2 min-w-0 flex-1 lg:order-1">
          <div className="flex flex-wrap items-center gap-s-2xs">
            <span className="inline-flex items-center gap-s-2xs rounded-full bg-ink-card-fill px-s-xs py-s-2xs text-micro font-extrabold uppercase tracking-[0.08em] text-on-ink-card-accent">
              <Icon icon={Target} size="xs" active />
              365-Day Challenge
            </span>
            <StatusPill label={statusPill.label} tone={statusPill.tone} />
          </div>

          <h2
            id="challenge-hero-heading"
            className="mt-s-sm break-words text-balance text-heading font-extrabold tracking-[-0.03em] text-on-ink-card sm:text-display-sm"
          >
            {heading}
          </h2>
          <p className="mt-s-xs max-w-lg break-words text-body leading-relaxed text-on-ink-card-muted sm:text-input">{body}</p>

          <div className="mt-s-md flex flex-col gap-s-xs sm:flex-row sm:flex-wrap sm:items-center">{actions}</div>
          <p className="mt-s-xs break-words text-caption leading-relaxed text-on-ink-card-muted">{note}</p>
        </div>

        <div className="order-1 lg:order-2">
          <ProgressRing percent={percent} count={activeCount} />
        </div>
      </div>

      <dl className="mt-s-lg grid grid-cols-2 gap-s-sm border-t border-ink-card-border pt-s-md sm:grid-cols-4 sm:gap-s-sm">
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
