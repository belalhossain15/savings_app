'use client';

import Link from 'next/link';
import { InstallIconButton } from '@/components/pwa/InstallControls';
import { Logo } from '@/components/ui/Logo';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { initials } from '@/lib/utils';
import { ThemeToggle } from './ThemeToggle';

/** Sticky app bar for mobile and tablet widths. */
export function MobileTopBar() {
  const displayName = useSavingsStore((state) => state.profile?.displayName ?? 'Saver');

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
      <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <Link href="/dashboard" aria-label="RollSave dashboard" className="flex items-center gap-2 rounded-2xl">
          <Logo markClassName="size-8" wordClassName="text-[18px]" />
        </Link>
        <div className="flex items-center gap-2">
          <InstallIconButton />
          <ThemeToggle />
          <Link
            href="/settings"
            aria-label="Profile and settings"
            className="grid size-9 place-items-center rounded-full bg-primary text-xs font-extrabold text-on-primary"
          >
            {initials(displayName)}
          </Link>
        </div>
      </div>
    </header>
  );
}
