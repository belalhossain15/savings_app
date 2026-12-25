'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { NAV_ITEMS, isNavActive } from './nav-items';

/** Floating mobile tab bar with a chunky 3D active pill. */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main navigation"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+10px)] z-40 mx-auto max-w-md lg:hidden"
    >
      <ul className="grid h-[68px] grid-cols-5 items-center gap-0.5 rounded-[26px] border border-border bg-surface/95 px-1.5 shadow-float backdrop-blur-xl">
        {NAV_ITEMS.map((item) => {
          const active = isNavActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'mx-auto flex w-full flex-col items-center justify-center gap-1 text-[10.5px] font-semibold leading-none transition-colors',
                  active ? 'text-ink' : 'text-muted hover:text-ink',
                )}
              >
                <span
                  className={cn(
                    'grid h-9 w-full max-w-[54px] place-items-center rounded-[16px] transition-all duration-200',
                    active && 'bg-primary text-on-primary shadow-[0_3px_0_0_var(--edge-primary)]',
                  )}
                >
                  <Icon className="size-[20px]" aria-hidden />
                </span>
                <span className="leading-none">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
