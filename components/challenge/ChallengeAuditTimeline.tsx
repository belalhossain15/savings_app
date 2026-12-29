'use client';

import { CircleCheck, Pencil, Trash2, type LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatBDT } from '@/lib/savings/currency';
import { formatDateMedium, formatDateTime } from '@/lib/savings/dates';
import type { AuditAction, ChallengeAuditLog } from '@/types/domain';
import { cn } from '@/lib/utils';

const ACTION_META: Record<AuditAction, { label: string; icon: LucideIcon; tone: string }> = {
  created: { label: 'Amount saved', icon: CircleCheck, tone: 'bg-accent-soft text-accent-strong' },
  edited: { label: 'Saving edited', icon: Pencil, tone: 'bg-surface-3 text-ink' },
  deleted: { label: 'Saving deleted', icon: Trash2, tone: 'bg-danger-soft text-danger-strong' },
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
    <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
      <span className="font-medium text-muted">{label}: </span>
      <span className="font-medium text-ink line-through decoration-danger/50">{before}</span>
      <span className="mx-1.5 text-muted">→</span>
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
  const Icon = meta.icon;
  const before = log.previousValue;
  const after = log.newValue;

  return (
    <li className="relative flex gap-3.5 pb-5 last:pb-0">
      <span
        className="absolute start-[17px] top-10 h-[calc(100%-2.5rem)] w-px bg-border last:hidden"
        aria-hidden
      />
      <span className={cn('relative grid size-9 shrink-0 place-items-center rounded-full', meta.tone)}>
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-ink">{meta.label}</p>
          {isLatest ? <Badge tone="outline">Latest</Badge> : null}
          {log.action === 'created' && log.metadata.late ? <Badge tone="warning">Late catch-up</Badge> : null}
          {log.metadata.source === 'import' ? <Badge tone="neutral">Imported</Badge> : null}
        </div>
        <p className="mt-0.5 text-xs text-muted">{formatDateTime(log.createdAt, timeZone)}</p>

        {log.action === 'created' && after ? (
          <p className="mt-2 text-sm text-ink-soft">
            Saved <span className="font-semibold text-ink">{formatBDT(after.amountMinor)}</span> (#{after.number}) for{' '}
            <span className="font-medium text-ink">{formatDateMedium(after.savedDate)}</span>
          </p>
        ) : log.action === 'deleted' && before ? (
          <p className="mt-2 text-sm text-ink-soft">
            Removed <span className="font-semibold text-ink">{formatBDT(before.amountMinor)}</span> (#{before.number})
            for <span className="font-medium text-ink">{formatDateMedium(before.savedDate)}</span>
          </p>
        ) : log.action === 'edited' && before && after ? (
          <div className="mt-2">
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
              <p className="mt-1.5 text-[13px] text-muted">Details re-saved without changes.</p>
            ) : null}
          </div>
        ) : null}

        {log.metadata.reason ? (
          <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-[13px] leading-relaxed text-ink-soft">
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
