'use client';

import Link from 'next/link';
import { ArrowRight, Target } from '@/components/ui/icons';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/button-styles';
import { Card, CardTitle } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToday } from '@/hooks/useToday';
import { currentChallengeRound, getChallengeProgress } from '@/lib/challenge/engine';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateMedium, toDateKey } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';

/**
 * Dashboard entry point for the separate 365-Day Challenge tracker: live
 * progress for the current round, or an invitation to start one.
 */
export function ChallengeCard() {
  const profile = useSavingsStore((state) => state.profile)!;
  const challenges = useSavingsStore((state) => state.challenges);
  const challengeSavings = useSavingsStore((state) => state.challengeSavings);
  const today = useToday(profile.timezone);

  const round = currentChallengeRound(challenges);
  const progress = round ? getChallengeProgress(round, challengeSavings, today) : null;
  const completed = round?.status === 'completed' && progress;

  const todayCount = progress?.todayEntries.length ?? 0;
  const todaySavedMinor = progress?.todaySavedMinor ?? 0;

  let buttonLabel = 'Start challenge';
  let buttonVariant: 'primary' | 'soft' = 'soft';
  if (round && progress) {
    if (completed) {
      buttonLabel = 'View challenge';
    } else if (todayCount > 0) {
      buttonLabel = 'Save more';
      buttonVariant = 'primary';
    } else {
      buttonLabel = "Save today's amount";
      buttonVariant = 'primary';
    }
  }

  let statusLine =
    'Pick any unsaved amount from ৳1 to ৳365 — save as often as you like — and finish with ৳66,795.';
  if (round && progress) {
    if (completed) {
      const completedDate = round.completedAt
        ? toDateKey(new Date(round.completedAt), profile.timezone)
        : today;
      statusLine = `Challenge complete! All 365 amounts saved by ${formatDateMedium(completedDate)}.`;
    } else if (todayCount > 0) {
      const missed =
        progress.missedDates.length > 0
          ? ` ${progress.missedDates.length} missed ${progress.missedDates.length === 1 ? 'day' : 'days'} can still be filled late.`
          : '';
      statusLine = `Today: ${formatBDT(todaySavedMinor)} saved across ${todayCount} ${todayCount === 1 ? 'saving' : 'savings'}. Save more whenever you like.${missed}`;
    } else {
      statusLine =
        progress.missedDates.length > 0
          ? `Nothing saved today yet — pick any unsaved number. ${progress.missedDates.length} missed ${progress.missedDates.length === 1 ? 'day' : 'days'} can be filled late.`
          : 'Nothing saved today yet — pick any unsaved number.';
    }
  }

  return (
    <Card className="p-s-md">
      <div className="flex flex-col gap-s-md sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <CardTitle
            icon={Target}
            tone="warning"
            title="365-Day Challenge"
            description={
              round
                ? `Started ${formatDateMedium(round.startDate)} · separate from your dice total`
                : 'Separate from your dice total — ৳1 to ৳365 in any order.'
            }
            action={
              round ? (
                completed ? (
                  <Badge tone="accent">Completed</Badge>
                ) : (
                  <Badge tone="primary">{progress?.activeCount ?? 0} / 365</Badge>
                )
              ) : (
                <Badge tone="outline">New</Badge>
              )
            }
          />

          {round && progress ? (
            <div className="mt-s-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-x-s-xs gap-y-s-3xs">
                <p className="text-title font-extrabold leading-none tracking-tight text-ink numeric">
                  <AnimatedNumber
                    value={progress.savedMinor}
                    format={(value) => formatBDT(Math.round(value))}
                  />
                  <span className="ms-s-2xs text-label font-medium text-muted">
                    of {formatBDT(progress.totalMinor)}
                  </span>
                </p>
                <p className="text-caption font-semibold text-muted sm:ms-auto sm:text-end">
                  {progress.activeCount} of 365 struck off
                </p>
              </div>
              <ProgressBar
                value={(progress.activeCount / progress.totalCount) * 100}
                tone={completed ? 'accent' : 'primary'}
                size="sm"
                label="365-Day Challenge progress"
                className="mt-s-xs"
              />
              <p className="mt-s-xs text-caption leading-relaxed text-muted">{statusLine}</p>
            </div>
          ) : (
            <p className="mt-s-sm text-label leading-relaxed text-muted">
              {statusLine} No one-a-day limit; missed days can be filled later.
            </p>
          )}
        </div>

        <div className="shrink-0 sm:ps-s-2xs">
          <Link
            href="/challenge"
            className={buttonClassName({ variant: buttonVariant, className: 'w-full sm:w-auto' })}
          >
            {buttonLabel}
            <Icon icon={ArrowRight} size="sm" className="rtl:rotate-180" />
          </Link>
        </div>
      </div>
    </Card>
  );
}
