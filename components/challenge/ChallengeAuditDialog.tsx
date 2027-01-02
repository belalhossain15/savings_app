'use client';

import { useMemo } from 'react';
import { History } from '@/components/ui/icons';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { challengeAuditTrailFor } from '@/lib/challenge/engine';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { ChallengeAuditTimeline } from './ChallengeAuditTimeline';

/** Audit history dialog for one 365-Day Challenge saving. */
export function ChallengeAuditDialog({
  savingId,
  onClose,
}: {
  savingId: string | null;
  onClose: () => void;
}) {
  const challengeAuditLogs = useSavingsStore((state) => state.challengeAuditLogs);
  const timeZone = useSavingsStore((state) => state.profile?.timezone ?? 'Asia/Dhaka');
  const logs = useMemo(
    () => (savingId ? challengeAuditTrailFor(challengeAuditLogs, savingId) : []),
    [challengeAuditLogs, savingId],
  );

  return (
    <Modal
      open={Boolean(savingId)}
      onClose={onClose}
      title="Audit trail"
      description="Every saved, edited or withdrawn change for this challenge amount."
      size="md"
      icon={
        <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-ink-soft">
          <Icon icon={History} size="lg" />
        </span>
      }
    >
      {logs.length === 0 ? (
        <EmptyState
          icon={History}
          title="No history yet"
          description="Changes to this challenge saving will appear here."
          className="py-s-md"
        />
      ) : (
        <div className="max-h-[60vh] overflow-y-auto pe-s-3xs">
          <ChallengeAuditTimeline logs={logs} timeZone={timeZone} />
        </div>
      )}
    </Modal>
  );
}
