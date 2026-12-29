'use client';

import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/** Shared input styling (also used by Select and Textarea). */
export const inputBaseClass =
  'w-full rounded-2xl border border-transparent bg-surface-2 px-4 text-[15px] font-medium text-ink placeholder:text-muted/80 outline-none transition-[border-color,box-shadow,background-color] duration-150 focus:border-ink/35 focus:bg-surface focus:ring-4 focus:ring-ink/10 disabled:cursor-not-allowed disabled:opacity-55 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/15';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  leadingIcon?: ReactNode;
  trailing?: ReactNode;
  invalid?: boolean;
  wrapperClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, wrapperClassName, leadingIcon, trailing, invalid, ...props },
  ref,
) {
  return (
    <div className={cn('relative', wrapperClassName)}>
      {leadingIcon ? (
        <span className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted [&>svg]:size-[18px]">
          {leadingIcon}
        </span>
      ) : null}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(inputBaseClass, 'h-12', leadingIcon && 'ps-11', trailing && 'pe-12', className)}
        {...props}
      />
      {trailing ? <span className="absolute end-2 top-1/2 -translate-y-1/2">{trailing}</span> : null}
    </div>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalid, rows = 3, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(inputBaseClass, 'min-h-[84px] resize-y py-3 leading-relaxed', className)}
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
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label htmlFor={htmlFor} className="min-w-0 break-words text-sm font-semibold text-ink">
          {label}
        </label>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
      {error ? (
        <p role="alert" className="text-[13px] font-medium leading-snug text-danger-strong">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[13px] leading-snug text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
