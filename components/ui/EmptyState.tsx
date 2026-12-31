import type { ReactNode } from 'react';
import type { LucideIcon } from '@/components/ui/icons';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-s-md py-s-xl text-center', className)}>
      <span className="grid size-14 place-items-center rounded-tile bg-tile-lime text-on-tile">
        <Icon icon={icon} size="xl" />
      </span>
      <h3 className="mt-s-sm break-words text-balance text-heading-sm font-extrabold tracking-tight text-ink">{title}</h3>
      {description ? <p className="mt-s-2xs max-w-sm break-words text-pretty text-body leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-s-md">{action}</div> : null}
    </div>
  );
}
