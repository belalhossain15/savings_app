'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { CircleAlert, RefreshCw } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { LogoMark } from '@/components/ui/Logo';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { BottomNav } from './BottomNav';
import { MobileTopBar } from './MobileTopBar';
import { Sidebar } from './Sidebar';

function Backdrop() {
  return (
    <div className="app-bg" aria-hidden>
      <div className="app-bg__dots" />
    </div>
  );
}

function FullScreenLoader({ label }: { label: string }) {
  return (
    <div className="relative grid min-h-dvh place-items-center px-s-md">
      <Backdrop />
      <div className="relative z-10 flex flex-col items-center gap-s-sm text-center" role="status" aria-live="polite">
        <LogoMark className="size-12" />
        <div>
          <p className="text-base font-extrabold tracking-tight text-ink">RollSave</p>
          <p className="mt-s-3xs text-[13px] text-muted">{label}</p>
        </div>
        <span className="block h-1.5 w-32 overflow-hidden rounded-full bg-surface-3">
          <span className="block h-full w-1/2 animate-loader-bar rounded-full bg-ink" />
        </span>
      </div>
    </div>
  );
}

function ErrorScreen({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return (
    <div className="relative grid min-h-dvh place-items-center px-s-sm py-s-xl">
      <Backdrop />
      <Card className="relative z-10 w-full max-w-md p-s-lg text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-danger-soft text-danger-strong">
          <Icon icon={CircleAlert} size="lg" />
        </span>
        <h1 className="mt-s-sm break-words text-balance text-2xl font-extrabold leading-tight tracking-tight text-ink">
          We couldn&apos;t load your savings
        </h1>
        <Alert tone="danger" className="mt-s-sm text-start">
          {message ?? 'Something went wrong while reading the data saved in this browser.'}
        </Alert>
        <Button className="mt-s-md w-full" onClick={onRetry}>
          <Icon icon={RefreshCw} size="sm" />
          Try again
        </Button>
      </Card>
    </div>
  );
}

/**
 * Application frame: data loading/error states, decorative background,
 * desktop sidebar and mobile navigation. No sign-in — the data lives in this browser.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const savingsStatus = useSavingsStore((state) => state.status);
  const savingsError = useSavingsStore((state) => state.error);
  const hydrate = useSavingsStore((state) => state.hydrate);

  // The providers kick off hydration; this covers the rare case where the shell
  // mounts on its own (e.g. after a fast refresh) while the store is still idle.
  useEffect(() => {
    if (savingsStatus === 'idle') void hydrate();
  }, [savingsStatus, hydrate]);

  if (savingsStatus === 'error') {
    return <ErrorScreen message={savingsError} onRetry={() => void hydrate()} />;
  }

  if (savingsStatus !== 'ready') {
    return <FullScreenLoader label="Loading your savings…" />;
  }

  return (
    <div className="relative min-h-dvh">
      <Backdrop />
      <div className="relative z-10 flex min-h-dvh">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileTopBar />
          <main
            id="main-content"
            className="mx-auto w-full max-w-[1040px] flex-1 px-s-sm pb-32 pt-s-md sm:px-s-md sm:pt-s-lg lg:px-s-xl lg:pb-s-xl lg:pt-s-xl"
          >
            <div key={pathname} className="page-enter">
              {children}
            </div>
          </main>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
