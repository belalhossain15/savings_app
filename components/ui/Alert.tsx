import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

const TONES: Record<AlertTone, { icon: LucideIcon; iconColor: string }> = {
  info: { icon: Info, iconColor: 'text-ink-soft' },
  success: { icon: CircleCheck, iconColor: 'text-accent-strong' },
  warning: { icon: TriangleAlert, iconColor: 'text-warning-strong' },
  danger: { icon: CircleAlert, iconColor: 'text-danger-strong' },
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
      className={cn('flex items-start gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-sm leading-relaxed', className)}
    >
      <Icon className={cn('mt-0.5 size-[18px] shrink-0', config.iconColor)} aria-hidden />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold text-ink">{title}</p> : null}
        {children ? <div className={cn('text-ink-soft', title && 'mt-0.5')}>{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
