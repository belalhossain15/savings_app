'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { CircleAlert, CircleCheck, Info, X } from '@/components/ui/icons';
import { useUIStore } from '@/stores/useUIStore';
import { Icon } from './Icon';

const TONE_ICONS = {
  success: CircleCheck,
  error: CircleAlert,
  info: Info,
} as const;

export function Toaster() {
  const toasts = useUIStore((state) => state.toasts);
  const dismissToast = useUIStore((state) => state.dismissToast);

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="toaster safe-px pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+96px)] z-[130] flex flex-col items-center gap-s-2xs lg:bottom-6"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const toneIcon = TONE_ICONS[toast.tone];
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              role={toast.tone === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto flex w-full max-w-md items-center gap-s-xs rounded-full bg-ink-card py-s-3xs pe-s-3xs ps-s-md text-start text-body font-semibold text-on-ink-card shadow-overlay"
            >
              <Icon icon={toneIcon} size="md" className="text-primary" />
              <span className="min-w-0 flex-1 py-s-3xs leading-snug">{toast.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(toast.id)}
                className="-my-s-2xs grid size-11 shrink-0 place-items-center rounded-full text-on-ink-card-muted transition-colors hover:bg-ink-card-fill hover:text-on-ink-card focus-visible:outline-ring-on-dark"
              >
                <Icon icon={X} size="sm" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
