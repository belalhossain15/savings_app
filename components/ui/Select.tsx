'use client';

import { forwardRef, useContext, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from '@/components/ui/icons';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';
import { FieldControlContext, inputBaseClass } from './Input';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
  wrapperClassName?: string;
  invalid?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { options, className, wrapperClassName, invalid, id, 'aria-describedby': ariaDescribedBy, ...props },
  ref,
) {
  const field = useContext(FieldControlContext);
  const describedBy = [ariaDescribedBy, field?.describedBy].filter(Boolean).join(' ') || undefined;
  const isInvalid = Boolean(invalid || field?.invalid);
  return (
    <div className={cn('relative', wrapperClassName)}>
      <select
        ref={ref}
        id={id ?? field?.controlId}
        aria-invalid={isInvalid || undefined}
        aria-describedby={describedBy}
        className={cn(inputBaseClass, 'min-h-12 cursor-pointer appearance-none truncate py-s-2xs leading-snug pe-s-xl', className)}
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      <Icon
        icon={ChevronDown}
        size="sm"
        className="pointer-events-none absolute end-s-sm top-1/2 -translate-y-1/2 text-muted"
      />
    </div>
  );
});
