import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { IconTile, type TileTone } from './Card';

/**
 * Flat KPI tile used for summary statistics: a colorful icon tile, a label, a
 * big number and a hint. A hairline top rule separates it from its neighbours
 * instead of wrapping every number in its own card.
 */
export function StatTile({
  icon: Icon,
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
        <IconTile icon={Icon} tone={tone} className="size-9" iconClassName="size-[18px]" />
        <p className="min-w-0 flex-1 break-words text-[13px] font-semibold leading-snug text-ink-soft">{label}</p>
      </div>
      <p
        className={cn(
          'mt-s-xs break-words text-[26px] font-extrabold leading-[1.05] tracking-tight text-ink sm:text-[30px]',
          valueClassName,
        )}
      >
        {value}
      </p>
      {hint ? <p className="mt-s-2xs break-words text-xs leading-snug text-muted">{hint}</p> : null}
      {footer ? <div className="mt-s-xs">{footer}</div> : null}
    </div>
  );
}
