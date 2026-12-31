'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from '@/components/ui/icons';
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
      if (!dialog.open) {
        dialog.showModal();
        // React's autoFocus focuses on mount, which can happen before the native
        // dialog is open (its content is display:none until then). Apply the
        // intended initial focus once the dialog is actually modal.
        const preferred = dialog.querySelector<HTMLElement>('[autofocus], [data-autofocus]');
        if (preferred) {
          window.requestAnimationFrame(() => {
            if (dialog.open && dialog.contains(preferred) && document.activeElement !== preferred) {
              preferred.focus({ preventScroll: true });
            }
          });
        }
      }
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

  // Keep the focused field inside the scrollable panel when the on-screen
  // keyboard resizes or repositions the visual viewport. The panel (header,
  // body and actions together) stays scrollable rather than pinning a footer.
  useEffect(() => {
    if (!open) return undefined;
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    let frame = 0;
    let settle = 0;

    const ensureFocusedVisible = (): void => {
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || !dialog.contains(active)) return;
      const panel = dialog.querySelector<HTMLElement>('.modal-panel');
      if (!panel) return;
      const activeRect = active.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const viewport = window.visualViewport;
      const visibleTop = Math.max(panelRect.top, viewport ? viewport.offsetTop : panelRect.top);
      const visibleBottom = Math.min(
        panelRect.bottom,
        viewport ? viewport.offsetTop + Math.min(viewport.height, window.innerHeight) : panelRect.bottom,
      );
      const pad = 16;
      if (activeRect.bottom > visibleBottom - pad) {
        panel.scrollTop += activeRect.bottom - (visibleBottom - pad);
      } else if (activeRect.top < visibleTop + pad) {
        panel.scrollTop -= visibleTop + pad - activeRect.top;
      }
    };

    const schedule = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(ensureFocusedVisible);
      window.clearTimeout(settle);
      settle = window.setTimeout(ensureFocusedVisible, 320);
    };

    const onFocusIn = (): void => schedule();
    dialog.addEventListener('focusin', onFocusIn);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      dialog.removeEventListener('focusin', onFocusIn);
      window.visualViewport?.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={cn('modal', variant === 'sheet' ? 'modal--sheet' : 'modal--center', `modal--${size}`)}
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descriptionId : undefined}
      aria-busy={!dismissible || undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissibleRef.current) onCloseRef.current();
      }}
      onMouseDown={(event) => {
        if (event.target === dialogRef.current && dismissibleRef.current) onCloseRef.current();
      }}
    >
      <div className="modal-panel">
        {title || !hideClose ? (
          <div className="modal-pad-x flex items-start gap-s-xs pb-s-2xs pt-s-md">
            {icon ? <div className="shrink-0">{icon}</div> : null}
            <div className="min-w-0 flex-1">
              {title ? (
                <h2 id={titleId} className="break-words text-balance text-title font-extrabold leading-6 tracking-tight text-ink">
                  {title}
                </h2>
              ) : null}
              {description ? (
                <p id={descriptionId} className="mt-s-2xs break-words text-pretty text-body leading-relaxed text-muted">
                  {description}
                </p>
              ) : null}
            </div>
            {!hideClose ? (
              <IconButton
                label={dismissible ? 'Close dialog' : 'Close dialog — waiting for the current action'}
                size="icon-sm"
                onClick={onClose}
                disabled={!dismissible}
                className="-me-s-2xs -mt-s-2xs"
              >
                <Icon icon={X} size="md" />
              </IconButton>
            ) : null}
          </div>
        ) : null}
        <div className="modal-pad-x pb-s-md pt-s-xs">{children}</div>
        {footer ? (
          <div className="modal-pad-x flex flex-col-reverse gap-s-2xs border-t border-border py-s-sm sm:flex-row sm:flex-wrap sm:justify-end">
            {footer}
          </div>
        ) : null}
      </div>
    </dialog>
  );
}
