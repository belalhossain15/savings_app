'use client';

import { useId, useState, type FormEvent } from 'react';
import { CircleCheck, Target } from '@/components/ui/icons';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Field } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useBusyAction } from '@/hooks/useBusyAction';
import { fireConfetti } from '@/lib/confetti';
import { haptic } from '@/lib/haptics';
import { CHALLENGE_365_NUMBERS } from '@/lib/challenge/engine';
import { CHALLENGE_365_TOTAL_MINOR } from '@/lib/config';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateMedium } from '@/lib/savings/dates';
import { playConfirmSound } from '@/lib/sound/synth';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { ChallengeRound } from '@/types/domain';
import { cn, getErrorMessage } from '@/lib/utils';

export interface ChallengeEntryModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  today: string;
  /** The active round, or null when the first saving will start a new challenge. */
  activeRound: ChallengeRound | null;
  availableNumbers: number[];
  availableDates: string[];
  activeCount: number;
  initialNumber?: number | null;
  initialDate?: string | null;
  timeZone: string;
}

function dateOptionLabel(date: string, today: string): string {
  if (date === today) return `Today — ${formatDateMedium(date)}`;
  return `Earlier day — ${formatDateMedium(date)} (late)`;
}

/**
 * Explicit "I've Saved It" confirmation for one 365-Day Challenge amount.
 * Picking the first amount starts a new challenge; later amounts can be saved
 * for today (several times a day if wanted) or used to catch up a missed day
 * (marked late).
 */
export function ChallengeEntryModal(props: ChallengeEntryModalProps) {
  if (!props.open) return null;
  return (
    <ChallengeEntryForm
      key={`${props.initialNumber ?? 'none'}:${props.initialDate ?? 'none'}:${props.activeRound?.id ?? 'new'}:${props.open}`}
      {...props}
    />
  );
}

function ChallengeEntryForm({
  onClose,
  onSaved,
  today,
  activeRound,
  availableNumbers,
  availableDates,
  activeCount,
  initialNumber,
  initialDate,
  timeZone,
}: ChallengeEntryModalProps) {
  const addChallengeSaving = useSavingsStore((state) => state.addChallengeSaving);
  const toast = useUIStore((state) => state.toast);
  const numberLabelId = useId();
  const dateId = useId();

  const [selectedNumber, setSelectedNumber] = useState<number | null>(() =>
    initialNumber !== null && initialNumber !== undefined && availableNumbers.includes(initialNumber)
      ? initialNumber
      : null,
  );
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    if (initialDate && availableDates.includes(initialDate)) return initialDate;
    return availableDates[0] ?? today;
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, beginSaving, endSaving] = useBusyAction();
  const pickHintId = useId();

  const late = selectedDate < today;
  const willComplete = Boolean(activeRound) && activeCount + 1 >= CHALLENGE_365_NUMBERS.length;
  const dateOptions = availableDates.map((date) => ({ value: date, label: dateOptionLabel(date, today) }));
  if (!dateOptions.some((option) => option.value === selectedDate)) {
    dateOptions.unshift({ value: selectedDate, label: dateOptionLabel(selectedDate, today) });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (selectedNumber === null) {
      setError('Pick an amount from ৳1 to ৳365 first.');
      return;
    }
    if (!availableNumbers.includes(selectedNumber)) {
      setError('That amount was just saved. Pick another remaining amount.');
      return;
    }
    if (!availableDates.includes(selectedDate)) {
      setError('Choose today or an earlier day since this challenge started.');
      return;
    }
    if (!beginSaving()) return;
    setError(null);
    try {
      const saved = await addChallengeSaving({ number: selectedNumber, savedDate: selectedDate });
      haptic('success');
      fireConfetti();
      if (useUIStore.getState().soundEnabled) playConfirmSound();
      if (willComplete) {
        toast('365-Day Challenge complete — ৳66,795 saved!', 'success');
      } else {
        toast(
          `Saved ${formatBDT(saved.amountMinor)} for ${formatDateMedium(saved.savedDate)}${saved.savedDate < today ? ' (late)' : ''}.`,
          'success',
        );
      }
      onSaved();
      onClose();
    } catch (err) {
      haptic('error');
      setError(getErrorMessage(err, 'Could not save that amount. Please try again.'));
    } finally {
      endSaving();
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={activeRound ? "I've Saved It" : 'Start the 365-Day Challenge'}
      description={
        activeRound
          ? `Pick any remaining amount from ৳1 to ৳365 and confirm it for ${formatDateMedium(selectedDate)}. Add as many savings as you like each day.`
          : `Save any amount from ৳1 to ৳365 for today to start. All 365 amounts total ${formatBDT(CHALLENGE_365_TOTAL_MINOR)}.`
      }
      dismissible={!saving}
      size="lg"
      icon={
        <span className="grid size-10 place-items-center rounded-full bg-primary-soft text-primary-ink">
          <Icon icon={Target} size="lg" />
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-s-sm" noValidate>
        <dl className="flex flex-wrap items-stretch gap-s-xs">
          <div className="min-w-[140px] flex-1 rounded-tile bg-surface-2 px-s-sm py-s-xs">
            <dt className="text-caption font-semibold text-muted">Amount to save</dt>
            <dd className="mt-s-3xs text-heading-lg font-extrabold leading-none tracking-tight text-ink numeric">
              {selectedNumber === null ? '—' : formatBDT(selectedNumber * 100)}
            </dd>
          </div>
          <div className="min-w-[140px] flex-1 rounded-tile bg-surface-2 px-s-sm py-s-xs">
            <dt className="text-caption font-semibold text-muted">Saving day</dt>
            <dd className="mt-s-2xs text-body font-bold leading-tight text-ink">
              {selectedDate === today ? 'Today' : 'Earlier day'}
              <span className="block text-label font-medium text-muted">{formatDateMedium(selectedDate)}</span>
            </dd>
          </div>
        </dl>

        <div>
          <p id={numberLabelId} className="text-body font-semibold text-ink">
            Choose an amount <span className="font-medium text-muted">({availableNumbers.length} left)</span>
          </p>
          <div
            role="group"
            aria-labelledby={numberLabelId}
            className="mt-s-2xs grid max-h-[264px] grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-s-2xs overflow-y-auto rounded-tile bg-surface-2 p-s-xs"
          >
            {availableNumbers.map((number) => {
              const selected = number === selectedNumber;
              return (
                <button
                  key={number}
                  type="button"
                  disabled={saving}
                  aria-pressed={selected}
                  aria-label={`Save ${formatBDT(number * 100)}`}
                  onClick={() => {
                    setSelectedNumber(number);
                    setError(null);
                  }}
                  className={cn(
                    'grid min-h-11 place-items-center rounded-control border px-s-3xs text-caption font-bold numeric transition-[background-color,border-color,color,transform] duration-150 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-50',
                    selected
                      ? 'border-transparent bg-primary text-on-primary shadow-[0_2px_0_0_var(--edge-primary)]'
                      : 'border-border-control bg-surface text-ink-soft hover:border-ink hover:bg-surface-3',
                  )}
                >
                  {number}
                </button>
              );
            })}
          </div>
        </div>

        <Field
          label="Saving day"
          htmlFor={dateId}
          hint={
            activeRound
              ? 'Choose today — as often as you like — or an earlier day to catch up (marked late).'
              : 'A new challenge starts today with its first saving.'
          }
        >
          <Select
            id={dateId}
            value={selectedDate}
            onChange={(event) => {
              setSelectedDate(event.target.value);
              setError(null);
            }}
            options={dateOptions}
            wrapperClassName="sm:max-w-sm"
            disabled={saving}
          />
        </Field>

        {late ? (
          <Alert tone="warning" title="Late catch-up">
            <p className="text-label leading-relaxed">
              Counts for {formatDateMedium(selectedDate)} and is marked late. Use it for a day you saved but forgot to
              log.
            </p>
          </Alert>
        ) : null}

        {willComplete ? (
          <Alert tone="success" title="Final amount">
            <p className="text-label leading-relaxed">
              This is the last remaining amount. Confirming it completes the challenge with{' '}
              {formatBDT(CHALLENGE_365_TOTAL_MINOR)} saved.
            </p>
          </Alert>
        ) : null}

        {error ? (
          <p role="alert" className="text-label font-medium leading-snug text-danger-strong">
            {error}
          </p>
        ) : null}

        <p className="text-caption leading-relaxed text-muted">
          Confirm time: {formatDateMedium(today)} in {timeZone}. Save as often as you like — each amount 1–365 is used
          once.
        </p>

        {selectedNumber === null ? (
          <p id={pickHintId} className="text-caption leading-relaxed text-muted">
            Pick an amount above to continue.
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-s-2xs pt-s-3xs sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={saving}
            disabled={selectedNumber === null}
            aria-describedby={selectedNumber === null ? pickHintId : undefined}
          >
            {saving ? null : <Icon icon={CircleCheck} size="sm" />}
            {saving ? 'Saving…' : "I've Saved It"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
