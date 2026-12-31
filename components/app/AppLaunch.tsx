'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LogoMark } from '@/components/ui/Logo';

/**
 * App launch screen. RollSave is an app, not a website: the root URL simply
 * opens the dashboard. There is no sign-in — everything lives in this browser.
 */
export function AppLaunch() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard');
  }, [router]);

  return (
    <div className="relative grid min-h-dvh place-items-center px-s-md">
      <div className="app-bg" aria-hidden>
        <div className="app-bg__dots" />
      </div>
      <div className="relative z-10 flex flex-col items-center gap-s-sm text-center" role="status" aria-live="polite">
        <LogoMark className="size-16" />
        <div>
          <p className="text-heading-sm font-extrabold tracking-tight text-ink">RollSave</p>
          <p className="mt-s-3xs text-label text-muted">Opening your dashboard…</p>
        </div>
        <span className="block h-1.5 w-28 overflow-hidden rounded-full bg-surface-3">
          <span className="block h-full w-1/2 animate-loader-bar rounded-full bg-ink" />
        </span>
      </div>
    </div>
  );
}
