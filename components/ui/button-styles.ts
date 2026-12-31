import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'on-dark' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'danger-soft';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';
export type ButtonLinkSize = Exclude<ButtonSize, 'icon' | 'icon-sm'>;

/** Shared semantic surface for secondary actions placed on the dark ink-card hero. */
export const onDarkSurfaceClass =
  'border border-ink-card-border bg-ink-card-fill text-on-ink-card hover:bg-ink-card-fill-hover';

export const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'btn-edge-primary bg-primary text-on-primary hover:bg-primary-strong',
  'on-dark': onDarkSurfaceClass,
  secondary: 'btn-edge-secondary border border-border-control bg-surface-2 text-ink hover:bg-surface-3',
  soft: 'btn-edge-soft bg-primary-soft text-primary-ink hover:brightness-[0.97] dark:hover:brightness-110',
  ghost: 'text-ink-soft hover:bg-surface-2 hover:text-ink',
  danger: 'btn-edge-danger bg-danger text-on-danger hover:bg-danger-strong',
  'danger-soft': 'bg-danger-soft text-danger-strong hover:brightness-95 dark:hover:brightness-110',
};

export const BUTTON_SIZES: Record<ButtonSize, string> = {
  // Touch targets: compact buttons still keep a 44px (min-h-11) hit area.
  sm: 'min-h-11 gap-s-2xs rounded-full px-s-sm py-s-2xs text-label font-semibold leading-tight',
  md: 'min-h-11 gap-s-2xs rounded-full px-s-md py-s-2xs text-body font-semibold leading-tight',
  lg: 'min-h-[54px] gap-s-xs rounded-full px-s-lg py-s-xs text-input font-semibold leading-tight',
  icon: 'size-12 rounded-full',
  'icon-sm': 'size-11 rounded-full',
};

export const buttonBaseClass =
  'btn-3d inline-flex max-w-full shrink-0 select-none items-center justify-center text-center disabled:pointer-events-none disabled:opacity-50 [&>svg]:shrink-0';

/**
 * Class helper for links that are styled as buttons (e.g. `<Link>`), so we
 * never nest a `<button>` inside an `<a>` and every action link shares the same
 * shape, target size and pressed feedback as the button component.
 */
export function buttonClassName({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonLinkSize;
  className?: string;
} = {}): string {
  return cn(buttonBaseClass, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className);
}
