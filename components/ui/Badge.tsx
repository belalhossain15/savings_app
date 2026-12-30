import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export type BadgeTone = 'primary' | 'accent' | 'warning' | 'danger' | 'neutral' | 'outline';

const TONES: Record<BadgeTone, string> = {
  primary: 'bg-primary-soft text-primary-ink',
  accent: 'bg-accent-soft text-accent-strong',
  warning: 'bg-warning-soft text-warning-strong',
  danger: 'bg-danger-soft text-danger-strong',
  neutral: 'bg-surface-2 text-muted',
  outline: 'border border-border bg-transparent text-muted',
};

export function Badge({
  tone = 'neutral',
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-s-3xs break-words rounded-full px-s-xs py-s-3xs text-start text-[11px] font-semibold leading-tight',
        TONES[tone],
        className,
      )}
      {...props}
    />
  );
}
