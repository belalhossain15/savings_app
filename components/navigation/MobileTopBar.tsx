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
      <div className="safe-px flex min-h-16 flex-wrap items-center justify-between gap-s-xs gap-s-2xs py-s-2xs">
        <Link
          href="/dashboard"
          aria-label="RollSave dashboard"
          className="flex min-h-11 min-w-0 items-center gap-s-2xs rounded-tile transition-transform duration-150 active:scale-[0.98]"
        >
          <Logo markClassName="size-8" wordClassName="text-title" />
        </Link>
        <div className="ms-auto flex shrink-0 flex-wrap items-center justify-end gap-s-2xs">
          <InstallIconButton />
          <ThemeToggle />
          <Link
            href="/settings"
            aria-label="Profile and settings"
            className="grid size-11 place-items-center rounded-full bg-primary text-caption font-extrabold text-on-primary transition-transform duration-150 active:scale-95"
          >
            {initials(displayName)}
          </Link>
        </div>
      </div>
    </header>
  );
}
