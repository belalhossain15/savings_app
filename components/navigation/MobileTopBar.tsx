'use client';

import Link from 'next/link';
import { InstallIconButton } from '@/components/pwa/InstallControls';
import { Logo } from '@/components/ui/Logo';
import { useAuthStore } from '@/stores/useAuthStore';
import { initials } from '@/lib/utils';
import { ThemeToggle } from './ThemeToggle';

/** Sticky app bar for mobile and tablet widths. */
export function MobileTopBar() {
  const user = useAuthStore((state) => state.user);
  const demoMode = useAuthStore((state) => state.demoMode);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/dashboard" aria-label="RollSave dashboard" className="flex items-center gap-2 rounded-2xl">
          <Logo markClassName="size-8" wordClassName="text-[17px]" />
          {demoMode ? (
            <span
              className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted"
              title="Demo preview: data is stored only in this browser."
            >
              Demo
            </span>
          ) : null}
        </Link>
        <div className="flex items-center gap-2">
          <InstallIconButton />
          <ThemeToggle />
          <Link
            href="/settings"
            aria-label="Account settings"
            className="grid size-9 place-items-center rounded-2xl bg-primary text-xs font-bold text-on-primary shadow-[0_3px_0_0_var(--edge-primary)]"
          >
            {initials(user?.displayName ?? 'Saver')}
          </Link>
        </div>
      </div>
    </header>
  );
}
