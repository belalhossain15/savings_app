'use client';

import { CircleCheck, Minus, Pencil, type LucideIcon } from '@/components/ui/icons';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateMedium, formatDateTime } from '@/lib/savings/dates';
import type { AuditAction, ChallengeAuditLog } from '@/types/domain';
import { cn } from '@/lib/utils';

const ACTION_META: Record<AuditAction, { label: string; icon: LucideIcon; tone: string }> = {
  created: { label: 'Amount saved', icon: CircleCheck, tone: 'bg-accent-soft text-accent-strong' },
  edited: { label: 'Saving edited', icon: Pencil, tone: 'bg-surface-3 text-ink' },
  deleted: { label: 'Amount withdrawn', icon: Minus, tone: 'bg-danger-soft text-danger-strong' },
};

function ChangeRow({
  label,
  before,
  after,
}: {
  label: string;
  before: string;
  after: string;
}) {
  return (
    <p className="mt-s-2xs text-label leading-relaxed text-ink-soft">
      <span className="font-medium text-muted">{label}: </span>
      <span className="font-medium text-ink line-through decoration-danger/50">{before}</span>
      <span className="mx-s-2xs text-muted">→</span>
      <span className="font-semibold text-accent-strong">{after}</span>
    </p>
  );
}

function AuditEntry({
  log,
  timeZone,
  isLatest,
}: {
  log: ChallengeAuditLog;
  timeZone: string;
  isLatest: boolean;
}) {
  const meta = ACTION_META[log.action];
  const before = log.previousValue;
  const after = log.newValue;

  return (
    <li className="relative flex gap-s-sm pb-s-md last:pb-0">
      <span
        className="absolute start-[17px] top-10 h-[calc(100%-2.5rem)] w-px bg-border last:hidden"
        aria-hidden
      />
      <span className={cn('relative grid size-9 shrink-0 place-items-center rounded-full', meta.tone)}>
        <Icon icon={meta.icon} size="md" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-center gap-s-2xs">
          <p className="text-body font-semibold text-ink">{meta.label}</p>
          {isLatest ? <Badge tone="outline">Latest</Badge> : null}
          {log.action === 'created' && log.metadata.late ? <Badge tone="warning">Late catch-up</Badge> : null}
          {log.metadata.source === 'import' ? <Badge tone="neutral">Imported</Badge> : null}
        </div>
        <p className="mt-s-3xs text-caption text-muted">{formatDateTime(log.createdAt, timeZone)}</p>

        {log.action === 'created' && after ? (
          <p className="mt-s-2xs text-body text-ink-soft">
            Saved <span className="font-semibold text-ink numeric">{formatBDT(after.amountMinor)}</span> (#{after.number}) for{' '}
            <span className="font-medium text-ink">{formatDateMedium(after.savedDate)}</span>
          </p>
        ) : log.action === 'deleted' && before ? (
          <p className="mt-s-2xs text-body text-ink-soft">
            Withdrew <span className="font-semibold text-ink numeric">{formatBDT(before.amountMinor)}</span> (#{before.number})
            saved for <span className="font-medium text-ink">{formatDateMedium(before.savedDate)}</span>
          </p>
        ) : log.action === 'edited' && before && after ? (
          <div className="mt-s-2xs">
            {before.number !== after.number ? (
              <ChangeRow
                label="Amount"
                before={`${formatBDT(before.amountMinor)} (#${before.number})`}
                after={`${formatBDT(after.amountMinor)} (#${after.number})`}
              />
            ) : null}
            {before.savedDate !== after.savedDate ? (
              <ChangeRow
                label="Saving day"
                before={formatDateMedium(before.savedDate)}
                after={formatDateMedium(after.savedDate)}
              />
            ) : null}
            {before.number === after.number && before.savedDate === after.savedDate ? (
              <p className="mt-s-2xs text-label text-muted">Details re-saved without changes.</p>
            ) : null}
          </div>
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

/** Timeline of every create / edit / delete event for one 365-Day Challenge saving. */
export function ChallengeAuditTimeline({
  logs,
  timeZone,
}: {
  logs: ChallengeAuditLog[];
  timeZone: string;
}) {
  return (
    <ol className="flex flex-col">
      {logs.map((log, index) => (
        <AuditEntry key={log.id} log={log} timeZone={timeZone} isLatest={index === 0} />
      ))}
    </ol>
  );
}
