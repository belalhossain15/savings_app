'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { IconButton } from './Button';
import { Icon } from './Icon';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Center dialog on all screens, or a bottom sheet on mobile. */
  variant?: 'center' | 'sheet';
  dismissible?: boolean;
  hideClose?: boolean;
  icon?: ReactNode;
}

const SIZES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'sm:w-[min(92vw,380px)]',
  md: 'sm:w-[min(92vw,460px)]',
  lg: 'sm:w-[min(92vw,620px)]',
  xl: 'sm:w-[min(94vw,800px)]',
};

/**
 * Accessible modal built on the native <dialog> element (focus trapping,
 * Escape handling and inert background come from the browser).
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  variant = 'center',
  dismissible = true,
  hideClose = false,
  icon,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const onCloseRef = useRef(onClose);
  const dismissibleRef = useRef(dismissible);

  useEffect(() => {
    onCloseRef.current = onClose;
    dismissibleRef.current = dismissible;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = previousOverflow;
        if (dialog.open) dialog.close();
      };
    }
    if (dialog.open) dialog.close();
    return undefined;
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={cn('modal', variant === 'sheet' ? 'modal--sheet' : 'modal--center')}
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissibleRef.current) onCloseRef.current();
      }}
      onMouseDown={(event) => {
        if (event.target === dialogRef.current && dismissibleRef.current) onCloseRef.current();
      }}
    >
      <div className={cn('modal-panel', size === 'sm' ? 'sm:w-[min(92vw,380px)]' : '', SIZES[size])}>
        {title || !hideClose ? (
          <div className="flex items-start gap-s-xs px-s-md pb-s-2xs pt-s-md">
            {icon ? <div className="shrink-0">{icon}</div> : null}
            <div className="min-w-0 flex-1">
              {title ? (
                <h2 id={titleId} className="break-words text-balance text-lg font-extrabold leading-7 tracking-tight text-ink">
                  {title}
                </h2>
              ) : null}
              {description ? (
                <p id={descriptionId} className="mt-s-2xs break-words text-pretty text-sm leading-relaxed text-muted">
                  {description}
                </p>
              ) : null}
            </div>
            {!hideClose ? (
              <IconButton label="Close dialog" size="icon-sm" onClick={onClose} className="-me-s-2xs -mt-s-2xs">
                <Icon icon={X} size="md" />
              </IconButton>
            ) : null}
          </div>
        ) : null}
        <div className="px-s-md pb-s-md pt-s-xs">{children}</div>
        {footer ? (
          <div className="flex flex-col-reverse gap-s-2xs border-t border-border px-s-md py-s-sm sm:flex-row sm:flex-wrap sm:justify-end">
            {footer}
          </div>
        ) : null}
      </div>
    </dialog>
  );
}
