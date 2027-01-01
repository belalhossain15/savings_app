'use client';

import { useId, useMemo, useState, type FormEvent } from 'react';
import { Pencil } from '@/components/ui/icons';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Field, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useBusyAction } from '@/hooks/useBusyAction';
import { haptic } from '@/lib/haptics';
import { CHALLENGE_365_NUMBERS, challengeAmountMinor } from '@/lib/challenge/engine';
import { formatBDT } from '@/lib/savings/currency';
import { eachDay, formatDateFull, formatDateMedium } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import { cn, getErrorMessage } from '@/lib/utils';
import type { ChallengeSavingTarget } from './types';

function dateOptionLabel(date: string, today: string, currentDate: string): string {
  if (date === today) {
    return date === currentDate ? `Today — ${formatDateMedium(date)} (current)` : `Today — ${formatDateMedium(date)}`;
  }
  if (date === currentDate) return `${formatDateMedium(date)} (current saving)`;
  return `Missed day — ${formatDateMedium(date)} (late)`;
}

/**
 * Correct a 365-Day Challenge saving: pick a different unsaved number and/or
 * move it to another open day (today or a missed past day). Audit-logged.
 */
export function ChallengeEditModal({
  open,
  onClose,
  target,
  today,
}: {
  open: boolean;
  onClose: () => void;
  target: ChallengeSavingTarget | null;
  today: string;
}) {
  if (!target) return null;
  return (
    <ChallengeEditForm
      key={`${target.saving.id}:${target.saving.updatedAt}:${open ? 'open' : 'closed'}`}
      open={open}
      onClose={onClose}
      target={target}
      today={today}
    />
  );
}

function ChallengeEditForm({
  open,
  onClose,
  target,
  today,
}: {
  open: boolean;
  onClose: () => void;
  target: ChallengeSavingTarget;
  today: string;
}) {
  const { saving, round } = target;
  const challengeSavings = useSavingsStore((state) => state.challengeSavings);
  const editChallengeSaving = useSavingsStore((state) => state.editChallengeSaving);
  const toast = useUIStore((state) => state.toast);

  const [selectedNumber, setSelectedNumber] = useState(saving.number);
  const [selectedDate, setSelectedDate] = useState(saving.savedDate);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, beginSubmitting, endSubmitting] = useBusyAction();
  const dateId = useId();
  const reasonId = useId();

  const others = useMemo(
    () =>
      challengeSavings.filter(
        (entry) =>
          entry.challengeId === round.id && entry.deletedAt === null && entry.id !== saving.id,
      ),
    [challengeSavings, round.id, saving.id],
  );

  const availableNumbers = useMemo(() => {
    const used = new Set(others.map((entry) => entry.number));
    return CHALLENGE_365_NUMBERS.filter((number) => !used.has(number));
  }, [others]);

  const dateOptions = useMemo(() => {
    const used = new Set(others.map((entry) => entry.savedDate));
    const dates = eachDay(round.startDate, today)
      .filter((date) => !used.has(date))
      .reverse();
    if (!dates.includes(saving.savedDate)) {
      dates.unshift(saving.savedDate);
    }
    return dates.map((date) => ({
      value: date,
      label: dateOptionLabel(date, today, saving.savedDate),
    }));
  }, [others, round.startDate, saving.savedDate, today]);

  const numberChanged = selectedNumber !== saving.number;
  const dateChanged = selectedDate !== saving.savedDate;
  const dirty = numberChanged || dateChanged;
  const nextAmountMinor = challengeAmountMinor(selectedNumber);
  const nextIsLate = selectedDate < today;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!dirty) {
      setError('Pick a different amount or saving day first.');
      return;
    }
    if (!beginSubmitting()) return;
    setError(null);
    try {
      await editChallengeSaving(
        saving.id,
        {
          ...(numberChanged ? { number: selectedNumber } : {}),
          ...(dateChanged ? { savedDate: selectedDate } : {}),
        },
        reason.trim() || undefined,
      );
      haptic('success');
      toast('Challenge saving updated.', 'success');
      onClose();
    } catch (err) {
      haptic('error');
      setError(getErrorMessage(err, 'Could not update this challenge saving. Please try again.'));
    } finally {
      endSubmitting();
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit challenge saving"
      description={`Currently ${formatBDT(saving.amountMinor)} (#${saving.number}) for ${formatDateFull(saving.savedDate)}.`}
      dismissible={!submitting}
      size="lg"
      icon={
        <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-ink">
          <Icon icon={Pencil} size="lg" />
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-s-sm" noValidate>
        <div>
          <p className="text-body font-semibold text-ink">
            Amount number <span className="font-medium text-muted">({availableNumbers.length} available)</span>
          </p>
          <div
            role="group"
            aria-label="Choose a different amount number"
            className="mt-s-2xs grid max-h-[264px] grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-s-2xs overflow-y-auto rounded-tile bg-surface-2 p-s-xs"
          >
            {availableNumbers.map((number) => {
              const selected = number === selectedNumber;
              return (
                <button
                  key={number}
                  type="button"
                  disabled={submitting}
                  aria-pressed={selected}
                  aria-label={`Number ${number} — ${formatBDT(number * 100)}`}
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
          hint="Pick today or any unused day since the challenge started."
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
            disabled={submitting}
          />
        </Field>

        {dirty ? (
          <Alert tone="info" title="After saving">
            <p className="text-label leading-relaxed">
              Saving becomes <span className="font-semibold text-ink numeric">{formatBDT(nextAmountMinor)}</span> (#
              {selectedNumber}) for <span className="font-semibold text-ink">{formatDateMedium(selectedDate)}</span>
              {nextIsLate ? ' and is marked as a late catch-up.' : '.'} Previous values, reason and time stay in the
              audit trail.
            </p>
          </Alert>
        ) : null}

        <Field label="Reason (optional)" htmlFor={reasonId} hint="Why it changed — shown in the audit trail.">
          <Textarea
            id={reasonId}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={200}
            placeholder="e.g. Typed the wrong number."
            disabled={submitting}
          />
        </Field>

        {error ? (
          <p role="alert" className="text-label font-medium leading-snug text-danger-strong">
            {error}
          </p>
        ) : null}

        {!dirty ? (
          <p className="text-caption leading-relaxed text-muted">
            Change the amount or saving day to enable saving.
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-s-2xs pt-s-3xs sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting} disabled={!dirty}>
            {submitting ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
