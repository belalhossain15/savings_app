import type { HTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from '@/components/ui/icons';
import { cn } from '@/lib/utils';
import { Icon, type IconSize } from './Icon';

/**
 * Grouped surface used only for meaningful cards: interactive items, grouped
 * lists, data visualisations and settings sections. Simple stats and plain text
 * blocks stay flat (whitespace, hairlines and dividers) instead.
 */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('min-w-0 rounded-card border border-border bg-surface shadow-raised', className)} {...props} />;
}

export type TileTone = 'primary' | 'accent' | 'warning' | 'danger' | 'neutral';

/** Saturated decorative tiles: lime, blue, orange, rose — with dark ink icons for contrast. */
export const TILE_TONES: Record<TileTone, string> = {
  primary: 'bg-tile-lime text-on-tile',
  accent: 'bg-tile-blue text-on-tile',
  warning: 'bg-tile-orange text-on-tile',
  danger: 'bg-tile-rose text-on-tile',
  neutral: 'bg-surface-2 text-ink-soft',
};

export function IconTile({
  icon,
  tone = 'primary',
  className,
  iconSize = 'lg',
}: {
  icon: LucideIcon;
  tone?: TileTone;
  className?: string;
  iconSize?: IconSize;
}) {
  return (
    <span className={cn('grid size-10 shrink-0 place-items-center rounded-tile', TILE_TONES[tone], className)}>
      <Icon icon={icon} size={iconSize} />
    </span>
  );
}

/** Card heading with icon tile, used by dashboard cards and settings sections. */
export function CardTitle({
  icon,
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
    <div className={cn('flex flex-wrap items-start justify-between gap-x-s-xs gap-y-s-xs', className)}>
      <div className="flex min-w-0 flex-1 basis-[190px] items-start gap-s-xs">
        {icon ? <IconTile icon={icon} tone={tone} /> : null}
        <div className="min-w-0">
          <h2 id={id} className="break-words text-balance text-lead font-extrabold leading-6 tracking-tight text-ink">
            {title}
          </h2>
          {description ? (
            <p className="mt-s-2xs break-words text-pretty text-label leading-relaxed text-muted">{description}</p>
          ) : null}
        </div>
      </div>
      {action ? <div className="max-w-full shrink-0">{action}</div> : null}
    </div>
  );
}
