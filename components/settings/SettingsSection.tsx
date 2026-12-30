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
      <Card className="p-5 sm:p-6">
        <CardTitle id={`${id}-title`} icon={icon} title={title} description={description} tone={tone} action={badge} />
        <div className="mt-5 flex flex-col gap-5">{children}</div>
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
    <div className={`flex flex-col gap-3 rounded-2xl bg-surface-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 ${className ?? ''}`}>
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="block cursor-pointer break-words text-sm font-semibold text-ink">
            {title}
          </label>
        ) : (
          <p className="break-words text-sm font-semibold text-ink">{title}</p>
        )}
        {description ? <p className="mt-1 break-words text-[13px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
