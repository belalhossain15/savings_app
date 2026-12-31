import type { ReactNode } from 'react';
import type { LucideIcon } from '@/components/ui/icons';
import { cn } from '@/lib/utils';
import { IconTile, type TileTone } from './Card';

/**
 * Flat KPI tile used for summary statistics: a colorful icon tile, a label, a
 * big number and a hint. A hairline top rule separates it from its neighbours
 * instead of wrapping every number in its own card.
 */
export function StatTile({
  icon,
  label,
  value,
  hint,
  tone = 'neutral',
  className,
  valueClassName,
  footer,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: TileTone;
  className?: string;
  valueClassName?: string;
  footer?: ReactNode;
}) {
  return (
    <div className={cn('border-t border-border pt-s-sm', className)}>
      <div className="flex items-center gap-s-xs">
        <IconTile icon={icon} tone={tone} className="size-9" iconSize="md" />
        <p className="min-w-0 flex-1 break-words text-label font-semibold leading-snug text-ink-soft">{label}</p>
      </div>
      <p
        className={cn(
          'mt-s-xs break-words text-heading-lg font-extrabold leading-[1.05] tracking-tight text-ink numeric sm:text-display-sm',
          valueClassName,
        )}
      >
        {value}
      </p>
      {hint ? <p className="mt-s-2xs break-words text-caption leading-snug text-muted">{hint}</p> : null}
      {footer ? <div className="mt-s-xs">{footer}</div> : null}
    </div>
  );
}
