'use client';

import { haptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

/** Accessible on/off switch (role="switch"). */
export function Switch({ checked, onCheckedChange, disabled, id, className, ...aria }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        haptic('select');
        onCheckedChange(!checked);
      }}
      className={cn(
        'group inline-flex h-11 w-12 shrink-0 items-center justify-center rounded-full transition-transform duration-150 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...aria}
    >
      {/* Visual 48×28 track inside a 48×44 touch target. */}
      <span
        aria-hidden
        className={cn(
          'relative inline-flex h-7 w-12 items-center rounded-full border transition-colors duration-200 group-enabled:group-active:brightness-95',
          checked
            ? 'border-transparent bg-primary shadow-[var(--switch-track-shadow)]'
            : 'border-border-control bg-surface-3 shadow-[var(--switch-track-shadow)]',
        )}
      >
        <span
          className={cn(
            'absolute top-1/2 inline-block size-5 -translate-y-1/2 rounded-full shadow-[var(--switch-knob-shadow)] transition-[inset-inline-start,width] duration-200 ease-out group-enabled:group-active:w-6',
            checked ? 'start-[24px] bg-ink-card' : 'start-1 bg-on-ink-card ring-1 ring-border-control',
          )}
        />
      </span>
    </button>
  );
}
