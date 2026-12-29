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
        'w-full overflow-hidden rounded-full border border-border-control bg-surface-3 shadow-[var(--progress-track-shadow)]',
        size === 'sm' ? 'h-2' : size === 'lg' ? 'h-4' : 'h-3',
        trackClassName,
        className,
      )}
    >
      <div
        className={cn(
          'h-full rounded-full shadow-[var(--progress-fill-highlight)] transition-[width] duration-700 ease-out',
          TONES[tone],
          striped && 'progress-striped',
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
