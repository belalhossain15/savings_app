'use client';

import { LayoutGrid } from '@/components/ui/icons';
import { Badge } from '@/components/ui/Badge';
import { Card, CardTitle } from '@/components/ui/Card';
import { CHALLENGE_365_NUMBERS } from '@/lib/challenge/engine';
import { haptic } from '@/lib/haptics';
import { formatDateMedium } from '@/lib/savings/dates';
import type { ChallengeRound, ChallengeSaving } from '@/types/domain';
import { cn } from '@/lib/utils';

/**
 * Interactive 1–365 chart. Saved numbers are struck off and open their detail
 * dialog; unused numbers (including numbers freed by a withdrawal) open the
 * "I've Saved It" confirmation when a saving can currently be added.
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

  let description = 'Each amount ৳1–৳365 is saved once. Strike it off whenever you save it — several per day is fine.';
  if (round?.status === 'completed') {
    description = 'All 365 amounts are struck off. Tap any number to see when it was saved.';
  } else if (round && round.status !== 'active') {
    description = 'Past round. Tap a saved number to see its details.';
  }

  return (
    <Card id="challenge-grid" className="p-s-sm sm:p-s-md">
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

      <div className="mt-s-sm flex flex-wrap items-center gap-x-s-sm gap-y-s-2xs text-caption text-muted">
        <span className="inline-flex items-center gap-s-2xs">
          <span
            aria-hidden
            className="grid size-6 place-items-center rounded-swatch border border-primary-ink bg-primary-soft text-micro font-bold text-primary-ink line-through decoration-[1.5px]"
          >
            7
          </span>
          Saved &amp; struck off
        </span>
        <span className="inline-flex items-center gap-s-2xs">
          <span aria-hidden className="size-6 rounded-swatch border border-border-control bg-surface" />
          Not saved yet
        </span>
        <span className="ms-auto font-semibold text-ink-soft numeric">
          {savedCount} saved · {remainingCount} to go
        </span>
      </div>

      <p className="mt-s-xs text-caption leading-relaxed text-muted">{hint}</p>

      <div
        role="group"
        aria-label="Amounts from ৳1 to ৳365"
        className="mt-s-xs grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-s-2xs"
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
                if (!interactive) return;
                haptic(saved ? 'tap' : 'select');
                if (saved) onOpenSaving(saved.id);
                else if (canAddNumber) onAddNumber(number);
              }}
              className={cn(
                'grid min-h-11 place-items-center rounded-control border px-s-3xs text-caption font-bold numeric transition-[background-color,border-color,color,filter,transform] duration-150 enabled:active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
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
