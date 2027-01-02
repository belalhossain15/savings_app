'use client';

import { useMemo } from 'react';
import { Minus, Pencil, Target } from '@/components/ui/icons';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import {
  challengeAuditTrailFor,
  isChallengeSavingLate,
} from '@/lib/challenge/engine';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateFull, formatDateMedium, formatDateTime } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import type { ChallengeRound } from '@/types/domain';
import { ChallengeAuditTimeline } from './ChallengeAuditTimeline';

/**
 * Details + audit history for one struck-off challenge number. Opened from the
 * 1–365 chart; edit/withdraw are offered only when the round can still change.
 */
export function ChallengeDetailDialog({
  savingId,
  onClose,
  onEdit,
  onDelete,
  editable,
}: {
  savingId: string | null;
  onClose: () => void;
  onEdit: (savingId: string) => void;
  onDelete: (savingId: string) => void;
  editable: boolean;
}) {
  const challengeSavings = useSavingsStore((state) => state.challengeSavings);
  const challenges = useSavingsStore((state) => state.challenges);
  const challengeAuditLogs = useSavingsStore((state) => state.challengeAuditLogs);
  const timeZone = useSavingsStore((state) => state.profile?.timezone ?? 'Asia/Dhaka');

  const saving = useMemo(
    () => (savingId ? challengeSavings.find((item) => item.id === savingId && item.deletedAt === null) ?? null : null),
    [challengeSavings, savingId],
  );
  const round: ChallengeRound | null = useMemo(
    () => (saving ? challenges.find((item) => item.id === saving.challengeId) ?? null : null),
    [challenges, saving],
  );
  const logs = useMemo(
    () => (saving ? challengeAuditTrailFor(challengeAuditLogs, saving.id) : []),
    [challengeAuditLogs, saving],
  );

  if (!saving || !round) return null;

  const late = isChallengeSavingLate(saving, challengeAuditLogs, timeZone);

  return (
    <Modal
      open
      onClose={onClose}
      title="Challenge saving details"
      description={`Amount #${saving.number} for ${formatDateMedium(saving.savedDate)}`}
      size="md"
      icon={
        <span className="grid size-10 place-items-center rounded-full bg-primary-soft text-primary-ink">
          <Icon icon={Target} size="lg" />
        </span>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} className="sm:me-auto">
            Close
          </Button>
          {editable ? (
            <>
              <Button variant="danger-soft" onClick={() => onDelete(saving.id)}>
                <Icon icon={Minus} size="sm" />
                Withdraw
              </Button>
              <Button variant="soft" onClick={() => onEdit(saving.id)}>
                <Icon icon={Pencil} size="sm" />
                Edit saving
              </Button>
            </>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col gap-s-sm">
        <dl className="grid grid-cols-1 gap-s-xs sm:grid-cols-2">
          <div className="rounded-tile bg-surface-2 p-s-sm sm:col-span-2">
            <dt className="text-caption font-semibold text-muted">Amount saved</dt>
            <dd className="mt-s-3xs flex flex-wrap items-center gap-s-2xs">
              <span className="text-heading-lg font-extrabold leading-none tracking-tight text-ink">
                {formatBDT(saving.amountMinor)}
              </span>
              <Badge tone="neutral">Number {saving.number} of 365</Badge>
            </dd>
          </div>
          <div className="rounded-tile bg-surface-2 p-s-sm">
            <dt className="text-caption font-semibold text-muted">Saving day</dt>
            <dd className="mt-s-3xs text-body font-semibold leading-snug text-ink">{formatDateFull(saving.savedDate)}</dd>
            <dd className="mt-s-2xs flex flex-wrap gap-s-2xs">
              {late ? (
                <Badge tone="warning">Late catch-up</Badge>
              ) : (
                <Badge tone="accent">Confirmed for this day</Badge>
              )}
              {saving.source === 'import' ? <Badge tone="neutral">Imported</Badge> : null}
            </dd>
          </div>
          <div className="rounded-tile bg-surface-2 p-s-sm">
            <dt className="text-caption font-semibold text-muted">Confirmed on</dt>
            <dd className="mt-s-3xs text-body font-semibold leading-snug text-ink">
              {formatDateTime(saving.savedAt, timeZone)}
            </dd>
            <dd className="mt-s-2xs text-caption leading-snug text-muted">
              Challenge started {formatDateMedium(round.startDate)} · {timeZone}
            </dd>
          </div>
        </dl>

        <div>
          <h3 className="text-body font-bold text-ink">Audit trail</h3>
          {logs.length === 0 ? (
            <p className="mt-s-2xs rounded-tile bg-surface-2 px-s-sm py-s-xs text-label text-muted">
              No audit entries were recorded for this saving.
            </p>
          ) : (
            <div className="mt-s-xs max-h-[260px] overflow-y-auto pe-s-3xs">
              <ChallengeAuditTimeline logs={logs} timeZone={timeZone} />
            </div>
          )}
        </div>

        {!editable ? (
          <p className="rounded-tile bg-surface-2 px-s-sm py-s-xs text-label leading-relaxed text-muted">
            Past rounds are read-only.
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
