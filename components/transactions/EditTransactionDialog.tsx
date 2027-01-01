'use client';

import { useId, useState, type FormEvent } from 'react';
import { Pencil } from '@/components/ui/icons';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Field, Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useBusyAction } from '@/hooks/useBusyAction';
import { MAX_TXN_MINOR, MIN_TXN_MINOR } from '@/lib/config';
import { haptic } from '@/lib/haptics';
import { formatBDT, minorToInput, parseBDT } from '@/lib/savings/currency';
import { formatDateFull } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { DailyRoll, SavingsTransaction } from '@/types/domain';
import { getErrorMessage } from '@/lib/utils';

const QUICK_ADD_TAKA = [10, 50, 100] as const;

export interface TransactionDialogTarget {
  roll: DailyRoll;
  transaction: SavingsTransaction;
}

/** Edit the saved amount for a confirmed day. Keeps an audit trail entry. */
export function EditTransactionDialog({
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
    <EditTransactionForm
      key={`${target.transaction.id}:${target.transaction.updatedAt}:${open ? 'open' : 'closed'}`}
      open={open}
      onClose={onClose}
      roll={target.roll}
      transaction={target.transaction}
    />
  );
}

function EditTransactionForm({
  open,
  onClose,
  roll,
  transaction,
}: {
  open: boolean;
  onClose: () => void;
  roll: DailyRoll;
  transaction: SavingsTransaction;
}) {
  const editTransaction = useSavingsStore((state) => state.editTransaction);
  const toast = useUIStore((state) => state.toast);
  const [amount, setAmount] = useState(() => minorToInput(transaction.amountMinor));
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, beginSaving, endSaving] = useBusyAction();
  const fieldId = useId();
  const reasonId = useId();

  const parsedPreview = parseBDT(amount);
  const targetChanged =
    parsedPreview.ok && parsedPreview.minor >= MIN_TXN_MINOR && parsedPreview.minor <= MAX_TXN_MINOR;

  function bumpAmount(taka: number): void {
    const parsed = parseBDT(amount);
    const base = parsed.ok ? parsed.minor : transaction.amountMinor;
    const next = Math.min(MAX_TXN_MINOR, base + taka * 100);
    setAmount(minorToInput(next));
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = parseBDT(amount);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    if (parsed.minor < MIN_TXN_MINOR) {
      setError(`Amount must be at least ${formatBDT(MIN_TXN_MINOR)}.`);
      return;
    }
    if (parsed.minor > MAX_TXN_MINOR) {
      setError(`Amount cannot be more than ${formatBDT(MAX_TXN_MINOR)}.`);
      return;
    }
    if (parsed.minor === transaction.amountMinor) {
      setError('That is already the saved amount. Change it or cancel.');
      return;
    }
    if (!beginSaving()) return;
    setError(null);
    try {
      await editTransaction(transaction.id, parsed.minor, reason.trim() || undefined);
      haptic('success');
      toast('Saving updated.', 'success');
      onClose();
    } catch (err) {
      haptic('error');
      setError(getErrorMessage(err, 'Could not update this saving. Please try again.'));
    } finally {
      endSaving();
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit saving"
      description={`${formatDateFull(roll.rollDate)} · rolled a ${roll.diceResult}`}
      dismissible={!saving}
      icon={
        <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-ink">
          <Icon icon={Pencil} size="lg" />
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-s-sm" noValidate>
        <Field
          label="Saved amount"
          htmlFor={fieldId}
          error={error}
          hint={
            <>
              Target was <span className="font-semibold text-ink-soft numeric">{formatBDT(roll.targetAmountMinor)}</span>. The
              change is recorded in the audit trail.
            </>
          }
        >
          <Input
            id={fieldId}
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setError(null);
            }}
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="0"
            invalid={Boolean(error)}
            leadingIcon={<span className="text-input font-bold text-ink-soft">৳</span>}
            autoFocus
            disabled={saving}
          />
        </Field>

        <div className="flex flex-wrap items-center gap-s-2xs">
          {roll.targetAmountMinor !== transaction.amountMinor ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setAmount(minorToInput(roll.targetAmountMinor));
                setError(null);
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-surface-2 px-s-sm py-s-2xs text-caption font-medium text-ink-soft transition-[background-color,color,transform] duration-150 hover:text-ink enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Match target · {formatBDT(roll.targetAmountMinor)}
            </button>
          ) : null}
          {QUICK_ADD_TAKA.map((taka) => (
            <button
              key={taka}
              type="button"
              disabled={saving}
              onClick={() => bumpAmount(taka)}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-surface-2 px-s-sm py-s-2xs text-caption font-medium text-ink-soft transition-[background-color,color,transform] duration-150 hover:text-ink enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
            >
              +{formatBDT(taka * 100)}
            </button>
          ))}
        </div>

        {targetChanged && parsedPreview.minor !== transaction.amountMinor ? (
          <p className="rounded-tile bg-surface-2 px-s-sm py-s-xs text-label text-ink-soft">
            New amount: <span className="font-semibold text-ink numeric">{formatBDT(parsedPreview.minor)}</span>
            {parsedPreview.minor !== roll.targetAmountMinor ? (
              <span className="text-muted"> · target {formatBDT(roll.targetAmountMinor)}</span>
            ) : null}
          </p>
        ) : null}

        <Field label="Reason (optional)" htmlFor={reasonId} hint="Why it changed — shown in the audit trail.">
          <Textarea
            id={reasonId}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={200}
            placeholder="e.g. Topped up the round-up."
            disabled={saving}
          />
        </Field>

        <div className="flex flex-col-reverse gap-s-2xs pt-s-3xs sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
