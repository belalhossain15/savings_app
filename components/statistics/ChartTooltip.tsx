import type { ReactNode } from 'react';

/**
 * Shared tooltip surface for the statistics charts. One layout keeps titles,
 * numeric values and supporting detail aligned across every chart.
 */
export function ChartTooltip({
  title,
  value,
  detail,
}: {
  title: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <div className="min-w-[140px] rounded-tile border border-border bg-surface px-s-sm py-s-xs shadow-overlay">
      <p className="text-caption leading-snug text-muted">{title}</p>
      <p className="mt-s-3xs text-lead font-semibold tracking-tight text-ink numeric">{value}</p>
      {detail ? <p className="mt-s-3xs text-caption leading-snug text-muted">{detail}</p> : null}
    </div>
  );
}
