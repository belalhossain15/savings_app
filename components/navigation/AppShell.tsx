'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { CloudOff, RefreshCw, TriangleAlert } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LogoMark } from '@/components/ui/Logo';
import { useAuthStore } from '@/stores/useAuthStore';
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
    <div className="relative grid min-h-dvh place-items-center px-6">
      <Backdrop />
      <div className="relative z-10 flex flex-col items-center gap-4 text-center" role="status" aria-live="polite">
        <LogoMark className="size-12" />
        <div>
          <p className="text-base font-semibold tracking-tight text-ink">RollSave</p>
          <p className="mt-1 text-[13px] text-muted">{label}</p>
        </div>
        <span className="block h-1.5 w-32 overflow-hidden rounded-full bg-surface-3">
          <span className="block h-full w-1/2 animate-loader-bar rounded-full bg-ink" />
        </span>
      </div>
    </div>
  );
}

function BackendNotice() {
  const signOut = useAuthStore((state) => state.signOut);
  const user = useAuthStore((state) => state.user);
  return (
    <div className="relative grid min-h-dvh place-items-center px-4 py-10">
      <Backdrop />
      <Card className="relative z-10 w-full max-w-lg p-7 sm:p-9">
        <span className="grid size-12 place-items-center rounded-full bg-surface-2 text-ink-soft">
          <CloudOff className="size-5" aria-hidden />
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-ink">
          Cloud backend arrives in Phase 3
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          You&apos;re signed in as <span className="font-semibold text-ink">{user?.email}</span>, but this build
          isn&apos;t connected to Supabase yet, so there is nowhere real to store your rolls. Rather than show
          fake numbers, RollSave stops here.
        </p>
        <div className="mt-5 rounded-2xl border border-border bg-surface-2 p-4 text-sm">
          <p className="font-semibold text-ink">Preview the interface with demo data</p>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            Set the following in <code className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-xs">.env.local</code>{' '}
            and restart the dev server:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-ink px-3.5 py-2.5 font-mono text-xs text-bg">
            NEXT_PUBLIC_DEMO_MODE=true
          </pre>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              signOut();
            }}
          >
            Sign out
          </Button>
        </div>
      </Card>
    </div>
  );
}

function ErrorScreen({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return (
    <div className="relative grid min-h-dvh place-items-center px-4 py-10">
      <Backdrop />
      <Card className="relative z-10 w-full max-w-md p-7 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-surface-2 text-danger-strong">
          <TriangleAlert className="size-5" aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-bold tracking-tight text-ink">We couldn&apos;t load your savings</h1>
        <Alert tone="danger" className="mt-4 text-left">
          {message ?? 'Something went wrong while reading your data.'}
        </Alert>
        <Button className="mt-5 w-full" onClick={onRetry}>
          <RefreshCw className="size-4" aria-hidden />
          Try again
        </Button>
      </Card>
    </div>
  );
}

/**
 * Authenticated application frame: auth guard, data loading/error states,
 * decorative background, desktop sidebar and mobile navigation.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const authStatus = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const demoMode = useAuthStore((state) => state.demoMode);
  const savingsStatus = useSavingsStore((state) => state.status);
  const savingsError = useSavingsStore((state) => state.error);
  const hydrate = useSavingsStore((state) => state.hydrate);

  const guest = authStatus === 'guest' || (authStatus === 'authenticated' && !user);

  useEffect(() => {
    if (!guest) return;
    const nextParam =
      pathname && pathname.startsWith('/') && !pathname.startsWith('//')
        ? `?next=${encodeURIComponent(pathname)}`
        : '';
    router.replace(`/login${nextParam}`);
  }, [guest, pathname, router]);

  if (authStatus === 'loading' || guest) {
    return <FullScreenLoader label={guest ? 'Taking you to sign in…' : 'Checking your session…'} />;
  }

  if (!demoMode) return <BackendNotice />;

  if (savingsStatus === 'loading' || savingsStatus === 'idle') {
    return <FullScreenLoader label="Loading your savings…" />;
  }

  if (savingsStatus === 'error' || !user) {
    return <ErrorScreen message={savingsError} onRetry={() => void hydrate(user!)} />;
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
            className="mx-auto w-full max-w-[1040px] flex-1 px-4 pb-32 pt-5 sm:px-6 sm:pt-7 lg:px-10 lg:pb-14 lg:pt-10"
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
