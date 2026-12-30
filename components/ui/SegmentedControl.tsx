'use client';

import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
}

/** Generic radio-group styled as a soft pill segmented control. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
  size = 'md',
  disabled = false,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={cn('inline-flex flex-wrap items-center gap-s-2xs', className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex min-w-0 flex-1 items-center justify-center gap-s-2xs rounded-full border px-s-sm py-s-2xs text-center leading-tight transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50',
              size === 'sm' ? 'min-h-11 text-xs' : 'min-h-11 px-s-sm text-sm',
              active
                ? 'btn-3d btn-edge-ink border-transparent bg-ink font-bold text-bg'
                : 'border-border-control bg-surface font-semibold text-muted hover:border-ink hover:text-ink',
            )}
          >
            {option.icon}
            {option.label}
            {active ? <Icon icon={Check} size="xs" active /> : null}
          </button>
        );
      })}
    </div>
  );
}
