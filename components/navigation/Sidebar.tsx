'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HardDrive } from '@/components/ui/icons';
import { InstallIconButton } from '@/components/pwa/InstallControls';
import { Icon } from '@/components/ui/Icon';
import { Logo } from '@/components/ui/Logo';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { haptic } from '@/lib/haptics';
import { cn, initials } from '@/lib/utils';
import { NAV_ITEMS, isNavActive } from './nav-items';
import { ThemeToggle } from './ThemeToggle';

/** Desktop sidebar navigation. */
export function Sidebar() {
  const pathname = usePathname();
  const displayName = useSavingsStore((state) => state.profile?.displayName ?? 'Saver');

  return (
    <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-e border-border px-s-sm py-s-md lg:flex">
      <Link
        href="/dashboard"
        aria-label="RollSave dashboard"
        className="flex min-h-11 items-center gap-s-2xs rounded-tile px-s-2xs py-s-3xs transition-transform duration-150 active:scale-[0.98]"
      >
        <Logo />
      </Link>

      <nav aria-label="Main navigation" className="mt-s-lg flex flex-col gap-s-2xs">
        {NAV_ITEMS.map((item) => {
          const active = isNavActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              onClick={() => haptic('tap')}
              className={cn(
                'flex min-h-11 items-center gap-s-xs rounded-full px-s-sm py-s-xs text-body font-bold transition-[background-color,color,transform] duration-200 active:scale-[0.98]',
                active ? 'bg-primary text-on-primary' : 'text-ink-soft hover:bg-surface hover:text-ink',
              )}
            >
              <Icon icon={item.icon} size="lg" active={active} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-s-xs border-t border-border pt-s-sm">
        <div className="flex items-center gap-s-xs">
          <span
            aria-hidden
            className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-body font-extrabold text-on-primary"
          >
            {initials(displayName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="break-words text-body font-extrabold leading-tight text-ink">{displayName}</p>
            <p className="mt-s-3xs flex items-start gap-s-3xs break-words text-micro font-medium leading-snug text-muted">
              <Icon icon={HardDrive} size="xs" className="mt-0.5" />
              Saved on this device
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-s-2xs border-t border-border pt-s-xs">
          <span className="text-caption font-semibold text-muted">Appearance</span>
          <div className="flex items-center gap-s-2xs">
            <InstallIconButton />
            <ThemeToggle />
          </div>
        </div>
      </div>
    </aside>
  );
}
