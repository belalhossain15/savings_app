import type { ReactNode } from 'react';
import type { LucideIcon } from '@/components/ui/icons';
import { Card, CardTitle, type TileTone } from '@/components/ui/Card';
import { cn } from '@/lib/utils';

/** One grouped settings section with a stable anchor id for the in-page section links. */
export function SettingsSection({
  id,
  icon,
  title,
  description,
  tone = 'primary',
  badge,
  children,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  description?: string;
  tone?: TileTone;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
      <Card className="p-s-md">
        <CardTitle id={`${id}-title`} icon={icon} title={title} description={description} tone={tone} action={badge} />
        <div className="mt-s-md flex flex-col gap-s-md">{children}</div>
      </Card>
    </section>
  );
}

const NOTE_TONES = {
  neutral: 'border-border-strong text-muted',
  primary: 'border-primary-ink text-primary-ink',
  accent: 'border-accent-strong text-ink-soft',
  warning: 'border-warning-strong text-ink-soft',
} as const;

/** Flat helper note / callout inside a settings section: a hairline rule, never a nested card. */
export function SettingNote({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: keyof typeof NOTE_TONES;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('border-s-2 ps-s-sm text-label leading-relaxed', NOTE_TONES[tone], className)}>
      {children}
    </div>
  );
}

/** Label + description on the left, control on the right; flat row separated by a hairline. */
export function SettingRow({
  title,
  description,
  htmlFor,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-s-xs border-t border-border pt-s-md first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-s-sm',
        className,
      )}
    >
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="block cursor-pointer break-words text-body font-semibold text-ink">
            {title}
          </label>
        ) : (
          <p className="break-words text-body font-semibold text-ink">{title}</p>
        )}
        {description ? <p className="mt-s-2xs break-words text-label leading-relaxed text-muted">{description}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
