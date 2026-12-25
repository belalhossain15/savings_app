import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Minimal KPI tile used on Statistics and the dashboard. */
export function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  className,
  valueClassName,
  footer,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Kept for API compatibility; tiles stay neutral in the minimal theme. */
  tone?: 'primary' | 'accent' | 'warning' | 'danger' | 'neutral';
  className?: string;
  valueClassName?: string;
  footer?: ReactNode;
}) {
  return (
    <div className={cn('card-3d rounded-[24px] border border-border bg-surface p-4 sm:p-5', className)}>
      <div className="flex items-center gap-2 text-muted">
        <Icon className="size-4 shrink-0" aria-hidden />
        <p className="min-w-0 truncate text-[13px] font-medium">{label}</p>
      </div>
      <p
        className={cn(
          'mt-2.5 break-words text-[26px] font-bold leading-none tracking-tight text-ink',
          valueClassName,
        )}
      >
        {value}
      </p>
      {hint ? <p className="mt-2 text-xs leading-snug text-muted">{hint}</p> : null}
      {footer ? <div className="mt-3">{footer}</div> : null}
    </div>
  );
}
