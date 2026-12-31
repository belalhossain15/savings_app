import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function PageHeader({
  title,
  subtitle,
  actions,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Kept for backwards compatibility; eyebrows are intentionally not rendered. */
  eyebrow?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('flex flex-col gap-s-xs sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        <h1 className="break-words text-pretty text-heading-lg font-extrabold tracking-[-0.03em] text-ink sm:text-heading-xl">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-s-2xs max-w-2xl break-words text-pretty text-body leading-relaxed text-muted">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex max-w-full shrink-0 flex-wrap items-center gap-s-2xs">{actions}</div> : null}
    </header>
  );
}
