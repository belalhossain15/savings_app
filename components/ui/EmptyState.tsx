import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export function EmptyState({
  icon: Icon,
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
    <div className={cn('flex flex-col items-center justify-center px-6 py-10 text-center', className)}>
      <span className="grid size-14 place-items-center rounded-[20px] bg-tile-lime text-on-tile">
        <Icon className="size-6" strokeWidth={2.4} aria-hidden />
      </span>
      <h3 className="mt-4 break-words text-balance text-lg font-extrabold tracking-tight text-ink">{title}</h3>
      {description ? <p className="mt-1.5 max-w-sm break-words text-pretty text-sm leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
