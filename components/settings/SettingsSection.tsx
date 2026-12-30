import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Card, CardTitle, type TileTone } from '@/components/ui/Card';

/** One settings card with a stable anchor id for the in-page section links. */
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
      <Card className="p-s-md sm:p-s-md">
        <CardTitle id={`${id}-title`} icon={icon} title={title} description={description} tone={tone} action={badge} />
        <div className="mt-s-md flex flex-col gap-s-md">{children}</div>
      </Card>
    </section>
  );
}

/** Label + description on the left, control on the right. */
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
    <div className={`flex flex-col gap-s-xs rounded-2xl bg-surface-2 px-s-sm py-s-sm sm:flex-row sm:items-center sm:justify-between sm:gap-s-sm ${className ?? ''}`}>
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="block cursor-pointer break-words text-sm font-semibold text-ink">
            {title}
          </label>
        ) : (
          <p className="break-words text-sm font-semibold text-ink">{title}</p>
        )}
        {description ? <p className="mt-s-2xs break-words text-[13px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
