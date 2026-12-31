'use client';

import { useId, useState, type FormEvent } from 'react';
import { Trash2 } from '@/components/ui/icons';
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
import type { TransactionDialogTarget } from './EditTransactionDialog';

/**
 * Soft-delete a confirmed saving. The roll goes back to "pending" so it can be
 * confirmed again later (counted for its original date). Audit history stays.
 */
export function DeleteTransactionDialog({
  open,
  onClose,
  target,
}: {
  open: boolean;
  onClose: () => void;
  target: TransactionDialogTarget | null;
}) {
  if (!target) return null;
  // Re-mount the form whenever the dialog re-opens or targets another saving,
  // so every open starts with a clean, in-sync form (no resetting effects).
  return (
    <DeleteTransactionForm
      key={`${target.transaction.id}:${target.transaction.updatedAt}:${open ? 'open' : 'closed'}`}
      open={open}
      onClose={onClose}
      roll={target.roll}
      transaction={target.transaction}
    />
  );
}

function DeleteTransactionForm({
  open,
  onClose,
  roll,
  transaction,
}: {
  open: boolean;
  onClose: () => void;
  roll: TransactionDialogTarget['roll'];
  transaction: TransactionDialogTarget['transaction'];
}) {
  const deleteTransaction = useSavingsStore((state) => state.deleteTransaction);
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
      await deleteTransaction(transaction.id, reason.trim() || undefined);
      haptic('select');
      toast('Saving deleted. That day is pending again.', 'info');
      onClose();
    } catch (err) {
      haptic('error');
      setError(getErrorMessage(err, 'Could not delete this saving. Please try again.'));
    } finally {
      endDeleting();
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Delete this saving?"
      description={`${formatDateFull(roll.rollDate)} · ${formatBDT(transaction.amountMinor)}`}
      dismissible={!deleting}
      icon={
        <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-danger-strong">
          <Icon icon={Trash2} size="lg" />
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-s-sm" noValidate>
        <Alert tone="warning" title="This reduces your totals">
          <p>
            {formatBDT(transaction.amountMinor)} is removed from your total, streak and charts. The roll for{' '}
            {formatDateFull(roll.rollDate)} becomes <span className="font-semibold">pending</span> again and can be
            confirmed any time. The audit trail is kept.
          </p>
        </Alert>

        <Field label="Reason (optional)" htmlFor={reasonId} error={error}>
          <Textarea
            id={reasonId}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={200}
            placeholder="e.g. Entered by mistake."
            invalid={Boolean(error)}
            disabled={deleting}
          />
        </Field>

        <div className="flex flex-col-reverse gap-s-2xs pt-s-3xs sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={deleting}>
            Keep saving
          </Button>
          <Button type="submit" variant="danger" loading={deleting}>
            {deleting ? 'Deleting…' : 'Delete saving'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
