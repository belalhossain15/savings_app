import type { LucideIcon, LucideProps } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * RollSave icon system: one licensed family (Lucide, ISC), a small optical
 * size scale and a single stroke weight. Icons are decorative by default and
 * hidden from assistive tech; pass `label` only when the icon itself carries
 * standalone meaning. `active` / `filled` are reserved for selection states.
 */
const ICON_SIZES = {
  /** 14px — inline metadata and compact badges. */
  xs: 'size-3.5',
  /** 16px — buttons, inputs and inline status icons. */
  sm: 'size-4',
  /** 18px — icon-only buttons, alerts and compact tiles. */
  md: 'size-[18px]',
  /** 20px — navigation, section headings and dialog icons. */
  lg: 'size-5',
  /** 24px — empty states and large illustrative icons. */
  xl: 'size-6',
} as const;

export type IconSize = keyof typeof ICON_SIZES;

export interface IconProps extends Omit<LucideProps, 'ref' | 'size' | 'strokeWidth'> {
  icon: LucideIcon;
  size?: IconSize;
  /** Selected/active state: slightly stronger stroke for emphasis. */
  active?: boolean;
  /** Justified solid variant for selection states whose silhouette still reads clearly. */
  filled?: boolean;
  /** Accessible name for a meaningful standalone icon. Omit for decorative icons. */
  label?: string;
}

export function Icon({
  icon: IconComponent,
  size = 'sm',
  active = false,
  filled = false,
  label,
  className,
  ...props
}: IconProps) {
  return (
    <IconComponent
      {...props}
      className={cn(ICON_SIZES[size], 'shrink-0', filled && 'fill-current', className)}
      strokeWidth={active ? 2.25 : 2}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    />
  );
}
