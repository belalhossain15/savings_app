import type { HTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The signature RollSave surface: soft radius, hairline border, raised 3D lip. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('card-3d rounded-[28px] border border-border bg-surface', className)} {...props} />;
}

export type TileTone = 'primary' | 'accent' | 'warning' | 'danger' | 'neutral';

export const TILE_TONES: Record<TileTone, string> = {
  primary: 'bg-primary-soft text-primary',
  accent: 'bg-accent-soft text-accent-strong',
  warning: 'bg-warning-soft text-warning-strong',
  danger: 'bg-danger-soft text-danger-strong',
  neutral: 'bg-surface-2 text-ink-soft',
};

export function IconTile({
  icon: Icon,
  tone = 'primary',
  className,
  iconClassName,
}: {
  icon: LucideIcon;
  tone?: TileTone;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <span className={cn('grid size-10 shrink-0 place-items-center rounded-2xl', TILE_TONES[tone], className)}>
      <Icon className={cn('size-5', iconClassName)} aria-hidden />
    </span>
  );
}

/** Card heading with icon tile, used by dashboard cards and settings sections. */
export function CardTitle({
  icon: Icon,
  title,
  description,
  tone = 'primary',
  action,
  className,
  id,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  tone?: TileTone;
  action?: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div className={cn('flex items-start justify-between gap-3', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {Icon ? <IconTile icon={Icon} tone={tone} /> : null}
        <div className="min-w-0">
          <h2 id={id} className="text-[15px] font-semibold leading-6 tracking-tight text-ink">
            {title}
          </h2>
          {description ? <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{description}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
