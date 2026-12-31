'use client';

import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { LoaderCircle } from '@/components/ui/icons';
import { haptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import {
  BUTTON_SIZES,
  BUTTON_VARIANTS,
  buttonBaseClass,
  buttonClassName,
  onDarkSurfaceClass,
  type ButtonSize,
  type ButtonVariant,
} from './button-styles';
import { Icon } from './Icon';

export { buttonClassName, onDarkSurfaceClass };
export type { ButtonLinkSize, ButtonSize, ButtonVariant } from './button-styles';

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
      className={cn(buttonBaseClass, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className)}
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
        buttonBaseClass,
        'inline-grid place-items-center',
        BUTTON_VARIANTS[variant],
        size === 'sm' && 'size-11 rounded-full',
        size === 'md' && 'size-12 rounded-full',
        size === 'icon-sm' && 'size-11 rounded-full',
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
