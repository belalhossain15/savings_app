import type { Metadata } from 'next';
import Link from 'next/link';
import { CloudOff } from 'lucide-react';
import { LogoMark } from '@/components/ui/Logo';

export const metadata: Metadata = {
  title: 'You’re offline',
  description: 'RollSave is offline. Reconnect to load the app again.',
};

/**
 * Served by the service worker when the app is opened without a connection and
 * the page was never cached. Keeps the markup to a plain link so it still works
 * if none of the app's JavaScript is cached yet.
 */
export default function OfflinePage() {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg px-4 py-10">
      <main id="main-content" className="w-full max-w-sm text-center">
        <LogoMark className="mx-auto size-12" />
        <span className="mx-auto mt-6 grid size-12 place-items-center rounded-full bg-surface-2 text-ink-soft">
          <CloudOff className="size-5" aria-hidden />
        </span>
        <h1 className="mt-4 break-words text-balance text-[28px] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
          You’re offline
        </h1>
        <p className="mx-auto mt-2 max-w-xs break-words text-pretty text-sm leading-relaxed text-muted">
          This screen needs a connection. Your saved rolls and settings on this device are safe — reconnect and try
          again.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-primary px-6 text-[15px] font-semibold text-on-primary transition-colors hover:bg-primary-strong"
        >
          Try again
        </Link>
      </main>
    </div>
  );
}
