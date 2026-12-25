import { cn } from '@/lib/utils';

export type ProgressTone = 'primary' | 'accent' | 'warning' | 'danger';

/* Primary is the reference-style ink bar in light mode and lime in dark mode (see --bar-fill). */
const TONES: Record<ProgressTone, string> = {
  primary: 'bg-bar-fill',
  accent: 'bg-accent',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

export function ProgressBar({
  value,
  tone = 'primary',
  size = 'md',
  label,
  className,
  trackClassName,
  striped = false,
}: {
  /** 0–100 */
  value: number;
  tone?: ProgressTone;
  size?: 'sm' | 'md' | 'lg';
  /** Accessible name for the progress bar. */
  label: string;
  className?: string;
  trackClassName?: string;
  striped?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn(
        'w-full overflow-hidden rounded-full bg-surface-3 shadow-[inset_0_1px_2px_rgba(19,24,17,0.08)]',
        size === 'sm' ? 'h-2' : size === 'lg' ? 'h-4' : 'h-3',
        trackClassName,
        className,
      )}
    >
      <div
        className={cn(
          'h-full rounded-full shadow-[inset_0_2px_0_rgba(255,255,255,0.28)] transition-[width] duration-700 ease-out',
          TONES[tone],
          striped &&
            'bg-[linear-gradient(45deg,rgba(255,255,255,0.22)_25%,transparent_25%,transparent_50%,rgba(255,255,255,0.22)_50%,rgba(255,255,255,0.22)_75%,transparent_75%,transparent)] bg-[length:14px_14px]',
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
