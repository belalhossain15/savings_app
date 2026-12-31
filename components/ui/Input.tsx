'use client';

import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { CircleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';

/** Shared input styling (also used by Select and Textarea). */
export const inputBaseClass =
  'w-full rounded-control border border-border-control bg-surface-2 px-s-sm text-[15px] font-medium text-ink placeholder:text-muted outline-none transition-[border-color,box-shadow,background-color] duration-150 focus:border-ring focus:bg-surface focus:ring-4 focus:ring-[color:var(--focus-ring-soft)] disabled:cursor-not-allowed disabled:bg-surface-3 disabled:opacity-60 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-[color:var(--danger-ring-soft)]';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  leadingIcon?: ReactNode;
  trailing?: ReactNode;
  invalid?: boolean;
  wrapperClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, wrapperClassName, leadingIcon, trailing, invalid, autoFocus, ...props },
  ref,
) {
  return (
    <div className={cn('relative', wrapperClassName)}>
      {leadingIcon ? (
        <span className="pointer-events-none absolute start-s-sm top-1/2 -translate-y-1/2 text-muted" aria-hidden>
          {leadingIcon}
        </span>
      ) : null}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        autoFocus={autoFocus}
        // Modal mounts closed (display:none), so React's commit-time focus can
        // miss; Modal uses this marker to focus after showModal().
        data-autofocus={autoFocus ? '' : undefined}
        className={cn(inputBaseClass, 'min-h-12 py-s-2xs leading-snug', leadingIcon && 'ps-12', trailing && 'pe-12', className)}
        {...props}
      />
      {trailing ? <span className="absolute end-s-3xs top-1/2 -translate-y-1/2">{trailing}</span> : null}
    </div>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalid, rows = 3, autoFocus, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      autoFocus={autoFocus}
      data-autofocus={autoFocus ? '' : undefined}
      className={cn(inputBaseClass, 'min-h-[84px] resize-y py-s-xs leading-relaxed', className)}
      {...props}
    />
  );
});

export interface FieldProps {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  error?: string | null;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Label + control + hint/error. Errors are announced with role="alert". */
export function Field({ label, htmlFor, hint, error, action, className, children }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-s-2xs', className)}>
      <div className="flex flex-wrap items-center justify-between gap-s-xs">
        <label htmlFor={htmlFor} className="min-w-0 break-words text-sm font-semibold text-ink">
          {label}
        </label>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
      {error ? (
        <p role="alert" className="flex items-start gap-s-2xs text-[13px] font-medium leading-snug text-danger-strong">
          <Icon icon={CircleAlert} size="sm" className="mt-0.5" />
          <span className="min-w-0">{error}</span>
        </p>
      ) : hint ? (
        <p className="text-[13px] leading-snug text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
