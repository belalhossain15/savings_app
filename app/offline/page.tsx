import type { Metadata } from 'next';
import Link from 'next/link';
import { CloudOff } from '@/components/ui/icons';
import { buttonClassName } from '@/components/ui/button-styles';
import { Icon } from '@/components/ui/Icon';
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
    <div className="grid min-h-dvh place-items-center bg-bg px-s-sm py-s-xl">
      <main id="main-content" className="w-full max-w-sm text-center">
        <LogoMark className="mx-auto size-12" />
        <span className="mx-auto mt-s-md grid size-12 place-items-center rounded-full bg-surface-2 text-ink-soft">
          <Icon icon={CloudOff} size="lg" />
        </span>
        <h1 className="mt-s-sm break-words text-balance text-heading-lg font-extrabold tracking-[-0.03em] text-ink">
          You’re offline
        </h1>
        <p className="mx-auto mt-s-2xs max-w-xs break-words text-pretty text-body leading-relaxed text-muted">
          This screen needs a connection. Your saved rolls and settings on this device are safe — reconnect and try
          again.
        </p>
        <Link href="/" className={buttonClassName({ size: 'lg', className: 'mt-s-md w-full sm:w-auto' })}>
          Try again
        </Link>
      </main>
    </div>
  );
}
