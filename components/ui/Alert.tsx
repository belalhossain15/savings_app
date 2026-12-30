import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

const TONES: Record<AlertTone, { icon: LucideIcon; iconColor: string; surface: string }> = {
  info: { icon: Info, iconColor: 'text-ink-soft', surface: 'bg-surface-2' },
  success: { icon: CircleCheck, iconColor: 'text-accent-strong', surface: 'bg-accent-soft' },
  warning: { icon: TriangleAlert, iconColor: 'text-warning-strong', surface: 'bg-warning-soft' },
  danger: { icon: CircleAlert, iconColor: 'text-danger-strong', surface: 'bg-danger-soft' },
};

export function Alert({
  tone = 'info',
  title,
  children,
  className,
  action,
}: {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  const config = TONES[tone];
  const Icon = config.icon;
  return (
    <div
      role={tone === 'danger' ? 'alert' : undefined}
      className={cn('flex items-start gap-s-xs rounded-tile px-s-sm py-s-xs text-sm leading-relaxed', config.surface, className)}
    >
      <Icon className={cn('mt-0.5 size-[18px] shrink-0', config.iconColor)} aria-hidden />
      <div className="min-w-0 flex-1">
        {title ? <p className="break-words font-semibold text-ink">{title}</p> : null}
        {children ? <div className={cn('break-words text-ink-soft', title && 'mt-s-3xs')}>{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
