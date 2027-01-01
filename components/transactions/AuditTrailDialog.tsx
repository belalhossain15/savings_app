'use client';

import { CircleCheck, History, Pencil, Trash2, type LucideIcon } from '@/components/ui/icons';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateFull, formatDateTime } from '@/lib/savings/dates';
import { auditTrailFor, auditTrailForDate } from '@/lib/savings/engine';
import { useSavingsStore } from '@/stores/useSavingsStore';
import type { AuditAction, AuditLog } from '@/types/domain';
import { cn } from '@/lib/utils';

const ACTION_META: Record<AuditAction, { label: string; icon: LucideIcon; tone: string }> = {
  created: { label: 'Saving confirmed', icon: CircleCheck, tone: 'bg-accent-soft text-accent-strong' },
  edited: { label: 'Amount edited', icon: Pencil, tone: 'bg-surface-3 text-ink' },
  deleted: { label: 'Saving deleted', icon: Trash2, tone: 'bg-danger-soft text-danger-strong' },
};

function AuditEntry({ log, timeZone, isLatest }: { log: AuditLog; timeZone: string; isLatest: boolean }) {
  const meta = ACTION_META[log.action];
  const before = log.previousValue?.amountMinor ?? null;
  const after = log.newValue?.amountMinor ?? null;
  return (
    <li className="relative flex gap-s-sm pb-s-md last:pb-0">
      <span className="absolute start-[17px] top-10 h-[calc(100%-2.5rem)] w-px bg-border last:hidden" aria-hidden />
      <span className={cn('relative grid size-9 shrink-0 place-items-center rounded-full', meta.tone)}>
        <Icon icon={meta.icon} size="md" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-center gap-s-2xs">
          <p className="break-words text-body font-semibold text-ink">{meta.label}</p>
          {isLatest ? <Badge tone="outline">Latest</Badge> : null}
          {log.metadata.late ? <Badge tone="warning">Late confirm</Badge> : null}
          {log.metadata.source === 'import' ? <Badge tone="neutral">Imported</Badge> : null}
        </div>
        <p className="mt-s-3xs text-caption text-muted">{formatDateTime(log.createdAt, timeZone)}</p>

        {log.action === 'edited' && before !== null && after !== null ? (
          <p className="mt-s-2xs text-body text-ink-soft">
            <span className="font-medium text-ink">{formatBDT(before)}</span>
            <span className="mx-s-2xs text-muted">→</span>
            <span className="font-medium text-accent-strong">{formatBDT(after)}</span>
          </p>
        ) : after !== null ? (
          <p className="mt-s-2xs text-body text-ink-soft">
            Amount <span className="font-semibold text-ink numeric">{formatBDT(after)}</span>
          </p>
        ) : null}

        {log.metadata.reason ? (
          <p className="mt-s-2xs rounded-tile bg-surface-2 px-s-xs py-s-2xs text-label leading-relaxed text-ink-soft">
            “{log.metadata.reason}”
          </p>
        ) : null}
      </div>
    </li>
  );
}

/** Timeline of every create / edit / delete event for one saving. */
export function AuditTrailDialog({
  open,
  onClose,
  transactionId,
  rollDate,
}: {
  open: boolean;
  onClose: () => void;
  transactionId: string | null;
  rollDate?: string | null;
}) {
  const auditLogs = useSavingsStore((state) => state.auditLogs);
  const timeZone = useSavingsStore((state) => state.profile?.timezone ?? 'Asia/Dhaka');
  // Prefer the roll date: it spans every transaction ever recorded for that
  // day, including ones that were deleted and later confirmed again.
  const logs = rollDate
    ? auditTrailForDate(auditLogs, rollDate)
    : transactionId
      ? auditTrailFor(auditLogs, transactionId)
      : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Audit trail"
      description={
        rollDate
          ? `Confirmed, edited and deleted savings recorded for ${formatDateFull(rollDate)}.`
          : 'Every change made to this saving.'
      }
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
          description="Changes to this saving will appear here."
          className="py-s-md"
        />
      ) : (
        <ol className="flex flex-col">
          {logs.map((log, index) => (
            <AuditEntry key={log.id} log={log} timeZone={timeZone} isLatest={index === 0} />
          ))}
        </ol>
      )}
    </Modal>
  );
}
