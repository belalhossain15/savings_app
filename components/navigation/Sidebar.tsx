'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HardDrive } from 'lucide-react';
import { InstallIconButton } from '@/components/pwa/InstallControls';
import { Logo } from '@/components/ui/Logo';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { cn, initials } from '@/lib/utils';
import { NAV_ITEMS, isNavActive } from './nav-items';
import { ThemeToggle } from './ThemeToggle';

/** Desktop sidebar navigation. */
export function Sidebar() {
  const pathname = usePathname();
  const displayName = useSavingsStore((state) => state.profile?.displayName ?? 'Saver');

  return (
    <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-e border-border px-s-sm py-s-md lg:flex">
      <Link href="/dashboard" aria-label="RollSave dashboard" className="flex items-center gap-s-2xs rounded-2xl px-s-2xs py-s-3xs">
        <Logo />
      </Link>

      <nav aria-label="Main navigation" className="mt-s-lg flex flex-col gap-s-2xs">
        {NAV_ITEMS.map((item) => {
          const active = isNavActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-11 items-center gap-s-xs rounded-full px-s-sm py-s-xs text-sm font-bold transition-colors duration-200',
                active ? 'bg-primary text-on-primary' : 'text-ink-soft hover:bg-surface hover:text-ink',
              )}
            >
              <Icon className="size-[19px] shrink-0" strokeWidth={active ? 2.6 : 2} aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-s-xs pt-s-md">
        <div className="rounded-[26px] border border-border bg-surface p-s-sm shadow-card">
          <div className="flex items-center gap-s-xs">
            <span
              aria-hidden
              className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-sm font-extrabold text-on-primary"
            >
              {initials(displayName)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-extrabold leading-tight text-ink">{displayName}</p>
              <p className="mt-s-3xs flex items-start gap-s-3xs break-words text-[11.5px] font-medium leading-snug text-muted">
                <HardDrive className="mt-0.5 size-3 shrink-0" aria-hidden />
                Saved on this device
              </p>
            </div>
          </div>
          <div className="mt-s-xs flex flex-wrap items-center justify-between gap-s-2xs border-t border-border pt-s-xs">
            <span className="text-xs font-semibold text-muted">Appearance</span>
            <div className="flex items-center gap-s-2xs">
              <InstallIconButton />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
