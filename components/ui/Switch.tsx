'use client';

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
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-primary shadow-[inset_0_1px_2px_rgba(0,0,0,0.14)]' : 'bg-surface-3 shadow-[inset_0_1px_2px_rgba(19,24,17,0.12)]',
        className,
      )}
      {...aria}
    >
      <span
        aria-hidden
        className={cn(
          'absolute top-1/2 inline-block size-5 -translate-y-1/2 rounded-full shadow-[0_1px_3px_rgba(19,24,17,0.3)] transition-[inset-inline-start] duration-200 ease-out',
          checked ? 'start-[24px] bg-ink-card' : 'start-1 bg-white',
        )}
      />
    </button>
  );
}
