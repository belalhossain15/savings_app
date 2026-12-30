import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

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
  sm: 'min-h-9 gap-1.5 rounded-full px-4 py-1.5 text-[13px] leading-tight',
  md: 'min-h-11 gap-2 rounded-full px-5 py-2 text-sm leading-tight',
  lg: 'min-h-[54px] gap-2.5 rounded-full px-7 py-3 text-[15px] leading-tight',
  icon: 'size-10 rounded-full',
  'icon-sm': 'size-9 rounded-full',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', loading = false, disabled, children, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        'btn-3d inline-flex max-w-full shrink-0 select-none items-center justify-center text-center font-semibold disabled:pointer-events-none disabled:opacity-50 [&>svg]:shrink-0',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading ? <LoaderCircle className="size-[18px] shrink-0 animate-spin" aria-hidden /> : null}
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
  { className, variant = 'ghost', size = 'sm', label, loading = false, disabled, children, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      disabled={disabled || loading}
      className={cn(
        'btn-3d inline-grid shrink-0 place-items-center disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading ? <LoaderCircle className="size-[18px] animate-spin" aria-hidden /> : children}
    </button>
  );
});
