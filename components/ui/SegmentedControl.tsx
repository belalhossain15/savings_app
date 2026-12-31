'use client';

import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Check } from '@/components/ui/icons';
import { haptic } from '@/lib/haptics';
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
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    if (disabled || options.length === 0) return;
    let nextIndex: number | null = null;
    const rtl = window.getComputedStyle(event.currentTarget).direction === 'rtl';

    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (index + (rtl ? -1 : 1) + options.length) % options.length;
        break;
      case 'ArrowLeft':
        nextIndex = (index + (rtl ? 1 : -1) + options.length) % options.length;
        break;
      case 'ArrowDown':
        nextIndex = (index + 1) % options.length;
        break;
      case 'ArrowUp':
        nextIndex = (index - 1 + options.length) % options.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = options.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextOption = options[nextIndex];
    if (!nextOption) return;
    haptic('select');
    onChange(nextOption.value);
    buttonRefs.current[nextIndex]?.focus({ preventScroll: true });
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={cn('inline-flex flex-wrap items-center gap-s-2xs', className)}
    >
      {options.map((option, index) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            ref={(element) => {
              buttonRefs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={disabled ? -1 : index === selectedIndex ? 0 : -1}
            disabled={disabled}
            onClick={() => {
              if (disabled) return;
              haptic('select');
              onChange(option.value);
            }}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              'inline-flex min-w-0 flex-1 items-center justify-center gap-s-2xs rounded-full border px-s-sm py-s-2xs text-center leading-tight transition-[background-color,border-color,color,box-shadow,transform] duration-150 disabled:cursor-not-allowed disabled:opacity-50',
              size === 'sm' ? 'min-h-11 text-caption' : 'min-h-11 px-s-sm text-body',
              active
                ? 'btn-3d btn-edge-ink border-transparent bg-ink font-bold text-bg'
                : 'border-border-control bg-surface font-semibold text-muted hover:border-ink hover:text-ink enabled:active:scale-[0.97]',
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
