'use client';

import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { LoaderCircle } from 'lucide-react';
import { haptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';

export type ButtonVariant = 'primary' | 'on-dark' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'danger-soft';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

/** Shared semantic surface for secondary actions placed on the dark ink-card hero. */
export const onDarkSurfaceClass =
  'border border-ink-card-border bg-ink-card-fill text-on-ink-card hover:bg-ink-card-fill-hover';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'btn-edge-primary bg-primary text-on-primary hover:bg-primary-strong',
  'on-dark': onDarkSurfaceClass,
  secondary: 'btn-edge-secondary border border-border-control bg-surface-2 text-ink hover:bg-surface-3',
  soft: 'btn-edge-soft bg-primary-soft text-primary-ink hover:brightness-[0.97] dark:hover:brightness-110',
  ghost: 'text-ink-soft hover:bg-surface-2 hover:text-ink',
  danger: 'btn-edge-danger bg-danger text-on-danger hover:bg-danger-strong',
  'danger-soft': 'bg-danger-soft text-danger-strong hover:brightness-95 dark:hover:brightness-110',
};

const SIZES: Record<ButtonSize, string> = {
  // Touch targets: compact buttons still keep a 44px (min-h-11) hit area.
  sm: 'min-h-11 gap-s-2xs rounded-full px-s-sm py-s-2xs text-[13px] leading-tight',
  md: 'min-h-11 gap-s-2xs rounded-full px-s-md py-s-2xs text-sm leading-tight',
  lg: 'min-h-[54px] gap-s-xs rounded-full px-s-lg py-s-xs text-[15px] leading-tight',
  icon: 'size-12 rounded-full',
  'icon-sm': 'size-11 rounded-full',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled,
    children,
    type = 'button',
    onClick,
    ...props
  },
  ref,
) {
  const unavailable = disabled || loading;
  return (
    <button
      ref={ref}
      type={type}
      disabled={unavailable}
      aria-busy={loading || undefined}
      className={cn(
        'btn-3d inline-flex max-w-full shrink-0 select-none items-center justify-center text-center font-semibold disabled:pointer-events-none disabled:opacity-50 [&>svg]:shrink-0',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      onClick={(event) => {
        if (unavailable) return;
        haptic('tap');
        onClick?.(event);
      }}
      {...props}
    >
      {loading ? <Icon icon={LoaderCircle} size="sm" className="animate-spin motion-reduce:animate-none" /> : null}
      {children}
    </button>
  );
});

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'icon-sm';
  label: string;
  loading?: boolean;
}

/** Square icon-only button with a required accessible label. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    className,
    variant = 'ghost',
    size = 'sm',
    label,
    loading = false,
    disabled,
    children,
    type = 'button',
    onClick,
    ...props
  },
  ref,
) {
  const unavailable = disabled || loading;
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      disabled={unavailable}
      aria-busy={loading || undefined}
      className={cn(
        'btn-3d inline-grid shrink-0 place-items-center disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      onClick={(event) => {
        if (unavailable) return;
        haptic('tap');
        onClick?.(event);
      }}
      {...props}
    >
      {loading ? <Icon icon={LoaderCircle} size="md" className="animate-spin motion-reduce:animate-none" /> : children}
    </button>
  );
});
