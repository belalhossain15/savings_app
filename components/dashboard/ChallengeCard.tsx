'use client';

import Link from 'next/link';
import { ArrowRight, Target } from 'lucide-react';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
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

  let buttonLabel = 'Start challenge';
  let buttonVariant: 'primary' | 'soft' = 'soft';
  if (round && progress) {
    if (completed) {
      buttonLabel = 'View challenge';
    } else if (progress.todayEntry && progress.missedDates.length === 0) {
      buttonLabel = 'Open challenge';
    } else if (progress.todayEntry) {
      buttonLabel = 'Catch up';
      buttonVariant = 'primary';
    } else {
      buttonLabel = "Save today's amount";
      buttonVariant = 'primary';
    }
  }

  let statusLine = 'Pick any amount from ৳1 to ৳365 each day, strike it off, and finish with ৳66,795.';
  if (round && progress) {
    if (completed) {
      const completedDate = round.completedAt
        ? toDateKey(new Date(round.completedAt), profile.timezone)
        : today;
      statusLine = `Challenge complete! All 365 amounts saved by ${formatDateMedium(completedDate)}.`;
    } else if (progress.todayEntry) {
      statusLine =
        progress.missedDates.length > 0
          ? `Today's saving is done — ${formatBDT(progress.todayEntry.amountMinor)}. ${progress.missedDates.length} missed ${progress.missedDates.length === 1 ? 'day' : 'days'} to catch up.`
          : `Today's saving is done — ${formatBDT(progress.todayEntry.amountMinor)}. A fresh amount unlocks tomorrow.`;
    } else {
      statusLine =
        progress.missedDates.length > 0
          ? `Today's amount is still open. ${progress.missedDates.length} missed ${progress.missedDates.length === 1 ? 'day' : 'days'} to catch up.`
          : "Today's amount is still open — pick any unsaved number.";
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <CardTitle
            icon={Target}
            tone="warning"
            title="365-Day Challenge"
            description={
              round
                ? `Started ${formatDateMedium(round.startDate)} · separate from your dice total`
                : 'A separate tracker — ৳1 to ৳365 in any order.'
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
            <div className="mt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-[17px] font-extrabold leading-none tracking-tight text-ink">
                  <AnimatedNumber
                    value={progress.savedMinor}
                    format={(value) => formatBDT(Math.round(value))}
                  />
                  <span className="ms-1.5 text-[13px] font-medium text-muted">
                    of {formatBDT(progress.totalMinor)}
                  </span>
                </p>
                <p className="text-xs font-semibold text-muted sm:ms-auto sm:text-end">
                  {progress.activeCount} of 365 struck off
                </p>
              </div>
              <ProgressBar
                value={(progress.activeCount / progress.totalCount) * 100}
                tone={completed ? 'accent' : 'primary'}
                size="sm"
                label="365-Day Challenge progress"
                className="mt-2.5"
              />
              <p className="mt-2.5 text-xs leading-relaxed text-muted">{statusLine}</p>
            </div>
          ) : (
            <p className="mt-4 text-[13px] leading-relaxed text-muted">
              {statusLine} One saving per calendar day; missed days can be filled later and are marked late.
            </p>
          )}
        </div>

        <div className="shrink-0 sm:ps-2">
          <Link href="/challenge" className="block">
            <Button variant={buttonVariant} className="w-full sm:w-auto">
              {buttonLabel}
              <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}
