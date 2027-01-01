'use client';

import {
  createContext,
  forwardRef,
  useContext,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { CircleAlert } from '@/components/ui/icons';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';

/** Shared input styling (also used by Select and Textarea). */
export const inputBaseClass =
  'w-full rounded-control border border-border-control bg-surface-2 px-s-sm text-input font-medium text-ink placeholder:text-muted outline-none transition-[border-color,box-shadow,background-color] duration-150 focus:border-ring focus:bg-surface focus:ring-4 focus:ring-[color:var(--focus-ring-soft)] disabled:cursor-not-allowed disabled:bg-surface-3 disabled:opacity-60 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-[color:var(--danger-ring-soft)]';

interface FieldControlContextValue {
  controlId?: string;
  describedBy?: string;
  invalid?: boolean;
}

export const FieldControlContext = createContext<FieldControlContextValue | null>(null);

/** Merge explicit props with the surrounding `Field`'s id/error/hint wiring. */
function useFieldControl({
  id,
  describedBy,
  invalid,
}: {
  id?: string;
  describedBy?: string;
  invalid?: boolean;
}) {
  const field = useContext(FieldControlContext);
  const mergedDescribedBy = [describedBy, field?.describedBy].filter(Boolean).join(' ') || undefined;
  return {
    id: id ?? field?.controlId,
    'aria-describedby': mergedDescribedBy,
    invalid: Boolean(invalid || field?.invalid),
  };
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  leadingIcon?: ReactNode;
  trailing?: ReactNode;
  invalid?: boolean;
  wrapperClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    className,
    wrapperClassName,
    leadingIcon,
    trailing,
    invalid,
    autoFocus,
    id,
    'aria-describedby': ariaDescribedBy,
    ...props
  },
  ref,
) {
  const field = useFieldControl({
    id,
    describedBy: ariaDescribedBy,
    invalid,
  });
  return (
    <div className={cn('relative', wrapperClassName)}>
      {leadingIcon ? (
        <span className="pointer-events-none absolute start-s-sm top-1/2 -translate-y-1/2 text-muted" aria-hidden>
          {leadingIcon}
        </span>
      ) : null}
      <input
        ref={ref}
        id={field.id}
        aria-invalid={field.invalid || undefined}
        aria-describedby={field['aria-describedby']}
        autoFocus={autoFocus}
        // Modal mounts closed (display:none), so React's commit-time focus can
        // miss; Modal uses this marker to focus after showModal().
        data-autofocus={autoFocus ? '' : undefined}
        className={cn(
          inputBaseClass,
          'min-h-12 py-s-2xs leading-snug',
          // Reserve room for the leading/trailing adornments, but cap the
          // reserve at large text sizes so the field never outgrows its box.
          leadingIcon && 'ps-[min(3rem,24%)]',
          trailing && 'pe-[min(3rem,24%)]',
          className,
        )}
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
  { className, invalid, rows = 3, autoFocus, id, 'aria-describedby': ariaDescribedBy, ...props },
  ref,
) {
  const field = useFieldControl({
    id,
    describedBy: ariaDescribedBy,
    invalid,
  });
  return (
    <textarea
      ref={ref}
      id={field.id}
      rows={rows}
      aria-invalid={field.invalid || undefined}
      aria-describedby={field['aria-describedby']}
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
  const autoId = useId();
  const controlId = htmlFor ?? `${autoId}-control`;
  const errorId = `${controlId}-error`;
  const hintId = `${controlId}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={cn('flex flex-col gap-s-2xs', className)}>
      <div className="flex flex-wrap items-center justify-between gap-s-xs">
        <label htmlFor={controlId} className="min-w-0 break-words text-body font-semibold text-ink">
          {label}
        </label>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <FieldControlContext.Provider value={{ controlId, describedBy, invalid: Boolean(error) }}>
        {children}
      </FieldControlContext.Provider>
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-start gap-s-2xs text-label font-medium leading-snug text-danger-strong"
        >
          <Icon icon={CircleAlert} size="sm" className="mt-0.5" />
          <span className="min-w-0">{error}</span>
        </p>
      ) : hint ? (
        <p id={hintId} className="text-label leading-snug text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
