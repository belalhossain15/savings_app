'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LogoMark } from '@/components/ui/Logo';
import { useAuthStore } from '@/stores/useAuthStore';

/**
 * App launch screen. RollSave is an app, not a website: the root URL never
 * shows a marketing page — it simply opens the dashboard for signed-in users
 * or the sign-in screen for everyone else.
 */
export function AppLaunch() {
  const router = useRouter();
  const status = useAuthStore((state) => state.status);

  useEffect(() => {
    if (status === 'loading') return;
    router.replace(status === 'authenticated' ? '/dashboard' : '/login');
  }, [status, router]);

  return (
    <div className="relative grid min-h-dvh place-items-center px-6">
      <div className="app-bg" aria-hidden>
        <div className="app-bg__dots" />
      </div>
      <div className="relative z-10 flex flex-col items-center gap-4 text-center" role="status" aria-live="polite">
        <LogoMark className="size-16" />
        <div>
          <p className="text-xl font-extrabold tracking-tight text-ink">RollSave</p>
          <p className="mt-1 text-[13px] text-muted">
            {status === 'authenticated' ? 'Opening your dashboard…' : 'Getting things ready…'}
          </p>
        </div>
        <span className="block h-1.5 w-28 overflow-hidden rounded-full bg-surface-3">
          <span className="block h-full w-1/2 animate-loader-bar rounded-full bg-primary" />
        </span>
      </div>
    </div>
  );
}
