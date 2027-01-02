'use client';

import { useId, useState, type FormEvent } from 'react';
import { Minus } from '@/components/ui/icons';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Field, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useBusyAction } from '@/hooks/useBusyAction';
import { haptic } from '@/lib/haptics';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateFull } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import { getErrorMessage } from '@/lib/utils';
import type { ChallengeSavingTarget } from './types';

/**
 * Withdraw (soft-delete) a 365-Day Challenge saving, e.g. after spending that
 * money. The amount leaves totals/progress and its number becomes available to
 * save again later; a completed current round reopens so it can be refilled.
 */
export function ChallengeDeleteModal({
  open,
  onClose,
  target,
}: {
  open: boolean;
  onClose: () => void;
  target: ChallengeSavingTarget | null;
}) {
  if (!target) return null;
  return (
    <ChallengeDeleteForm
      key={`${target.saving.id}:${target.saving.updatedAt}:${open ? 'open' : 'closed'}`}
      open={open}
      onClose={onClose}
      target={target}
    />
  );
}

function ChallengeDeleteForm({
  open,
  onClose,
  target,
}: {
  open: boolean;
  onClose: () => void;
  target: ChallengeSavingTarget;
}) {
  const { saving, round } = target;
  const deleteChallengeSaving = useSavingsStore((state) => state.deleteChallengeSaving);
  const toast = useUIStore((state) => state.toast);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [deleting, beginDeleting, endDeleting] = useBusyAction();
  const reasonId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!beginDeleting()) return;
    setError(null);
    try {
      await deleteChallengeSaving(saving.id, reason.trim() || undefined);
      haptic('select');
      toast(`Withdrew ${formatBDT(saving.amountMinor)} (#${saving.number}). Number ${saving.number} is free to save again later.`, 'info');
      onClose();
    } catch (err) {
      haptic('error');
      setError(getErrorMessage(err, 'Could not withdraw this challenge saving. Please try again.'));
    } finally {
      endDeleting();
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Withdraw this amount?"
      description={`${formatBDT(saving.amountMinor)} (#${saving.number}) for ${formatDateFull(saving.savedDate)}`}
      dismissible={!deleting}
      icon={
        <span className="grid size-10 place-items-center rounded-full bg-danger-soft text-danger-strong">
          <Icon icon={Minus} size="lg" />
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-s-sm" noValidate>
        <Alert tone="warning" title="This changes your 365-Day Challenge totals">
          <p>
            Use this when you spent or took money out of your savings. {formatBDT(saving.amountMinor)} (#{saving.number})
            is removed from this challenge’s total, streak and progress. Number {saving.number} becomes available again,
            so you can save that amount whenever you can.
            {round.status === 'completed'
              ? ' Because the challenge is currently complete, withdrawing this saving reopens it.'
              : ''}{' '}
            The audit trail is kept.
          </p>
        </Alert>

        <Field label="Reason (optional)" htmlFor={reasonId} error={error}>
          <Textarea
            id={reasonId}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={200}
            placeholder="e.g. Spent on groceries."
            invalid={Boolean(error)}
            disabled={deleting}
          />
        </Field>

        <div className="flex flex-col-reverse gap-s-2xs pt-s-3xs sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={deleting}>
            Keep saving
          </Button>
          <Button type="submit" variant="danger" loading={deleting}>
            {deleting ? 'Withdrawing…' : 'Withdraw amount'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
