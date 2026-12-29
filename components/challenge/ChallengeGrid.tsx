'use client';

import { LayoutGrid } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card, CardTitle } from '@/components/ui/Card';
import { CHALLENGE_365_NUMBERS } from '@/lib/challenge/engine';
import { formatDateMedium } from '@/lib/savings/dates';
import type { ChallengeRound, ChallengeSaving } from '@/types/domain';
import { cn } from '@/lib/utils';

/**
 * Interactive 1–365 chart. Saved numbers are struck off and open their detail
 * dialog; unused numbers open the "I've Saved It" confirmation when a saving
 * can currently be added.
 */
export function ChallengeGrid({
  round,
  savedByNumber,
  canAddNumber,
  hint,
  onAddNumber,
  onOpenSaving,
}: {
  round: ChallengeRound | null;
  savedByNumber: Map<number, ChallengeSaving>;
  canAddNumber: boolean;
  hint: string;
  onAddNumber: (number: number) => void;
  onOpenSaving: (savingId: string) => void;
}) {
  const savedCount = savedByNumber.size;
  const remainingCount = CHALLENGE_365_NUMBERS.length - savedCount;

  let description = 'Each amount from ৳1 to ৳365 is saved once — strike it off when it’s done.';
  if (round?.status === 'completed') {
    description = 'All 365 amounts are struck off. Tap any number to see when it was saved.';
  } else if (round && round.status !== 'active') {
    description = 'A past round of the 365-Day Challenge. Tap a saved number to see its details.';
  }

  return (
    <Card id="challenge-grid" className="p-4 sm:p-5">
      <CardTitle
        icon={LayoutGrid}
        tone="primary"
        title="The 1–365 chart"
        description={description}
        action={
          <Badge tone={savedCount === 365 ? 'accent' : 'primary'}>
            {savedCount} of 365 struck off
          </Badge>
        }
      />

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden
            className="grid size-5 place-items-center rounded-md border border-primary-ink bg-primary-soft text-[9px] font-bold text-primary-ink line-through decoration-[1.5px]"
          >
            7
          </span>
          Saved &amp; struck off
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="size-5 rounded-md border border-border-control bg-surface" />
          Not saved yet
        </span>
        <span className="ms-auto font-semibold text-ink-soft tabular-nums">
          {savedCount} saved · {remainingCount} to go
        </span>
      </div>

      <p className="mt-3 text-[12.5px] leading-relaxed text-muted">{hint}</p>

      <div
        role="group"
        aria-label="Amounts from ৳1 to ৳365"
        className="mt-3 grid grid-cols-10 gap-1 sm:grid-cols-[repeat(15,minmax(0,1fr))] sm:gap-1.5 lg:grid-cols-[repeat(20,minmax(0,1fr))]"
      >
        {CHALLENGE_365_NUMBERS.map((number) => {
          const saved = savedByNumber.get(number);
          const interactive = Boolean(saved) || canAddNumber;
          const label = saved
            ? `৳${number}, saved for ${formatDateMedium(saved.savedDate)}. View details.`
            : canAddNumber
              ? `৳${number}, not saved yet. Save this amount.`
              : `৳${number}, not saved yet.`;
          return (
            <button
              key={number}
              type="button"
              disabled={!interactive}
              aria-label={label}
              title={label}
              onClick={() => {
                if (saved) onOpenSaving(saved.id);
                else if (canAddNumber) onAddNumber(number);
              }}
              className={cn(
                'grid h-8 place-items-center rounded-[10px] border text-[11px] font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:h-9 sm:text-xs',
                saved
                  ? 'border-primary-ink bg-primary-soft text-primary-ink line-through decoration-[1.5px] decoration-primary-ink/60 hover:brightness-[0.96] dark:hover:brightness-110'
                  : canAddNumber
                    ? 'border-border-control bg-surface text-ink-soft hover:border-ink hover:bg-surface-2'
                    : 'cursor-default border-dashed border-border-control bg-surface text-muted',
              )}
            >
              {number}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
