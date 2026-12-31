import { cn } from '@/lib/utils';

/** RollSave brand mark: a chunky lime tile with a tilted ivory die and ink pips. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" role="img" aria-label="RollSave" className={cn('size-9', className)}>
      <defs>
        <linearGradient id="rs-logo-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--logo-bg-start)" />
          <stop offset="1" stopColor="var(--logo-bg-end)" />
        </linearGradient>
        <linearGradient id="rs-logo-die" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--logo-die-hi)" />
          <stop offset="1" stopColor="var(--logo-die-lo)" />
        </linearGradient>
      </defs>
      {/* 3D base lip */}
      <rect x="2" y="5" width="44" height="42" rx="14" fill="var(--logo-lip)" />
      <rect x="2" y="2" width="44" height="42" rx="14" fill="url(#rs-logo-bg)" />
      <rect x="3.2" y="3.2" width="41.6" height="39.6" rx="13" fill="none" stroke="var(--logo-border)" strokeWidth="1.2" />
      <g transform="rotate(-10 24 23)">
        <rect x="11" y="13" width="26" height="25" rx="8" fill="var(--logo-shadow)" opacity="0.45" />
        <rect x="11" y="11" width="26" height="25" rx="8" fill="url(#rs-logo-die)" />
        <circle cx="17.5" cy="17.5" r="2.4" fill="var(--logo-pip)" />
        <circle cx="30.5" cy="17.5" r="2.4" fill="var(--logo-pip)" />
        <circle cx="24" cy="23.5" r="2.6" fill="var(--logo-pip-center)" />
        <circle cx="17.5" cy="29.5" r="2.4" fill="var(--logo-pip)" />
        <circle cx="30.5" cy="29.5" r="2.4" fill="var(--logo-pip)" />
      </g>
    </svg>
  );
}

export function Logo({
  className,
  markClassName,
  showTagline = false,
  wordClassName,
}: {
  className?: string;
  markClassName?: string;
  showTagline?: boolean;
  wordClassName?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-s-xs', className)}>
      <LogoMark className={markClassName} />
      <span className="flex flex-col leading-none">
        <span className={cn('text-heading-sm font-extrabold tracking-tight text-ink', wordClassName)}>RollSave</span>
        {showTagline ? <span className="mt-s-3xs text-micro text-muted">Roll. Save. Repeat.</span> : null}
      </span>
    </span>
  );
}
