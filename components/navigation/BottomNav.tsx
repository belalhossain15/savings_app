'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/ui/Icon';
import { haptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { NAV_ITEMS, isNavActive } from './nav-items';

/** Floating near-black mobile tab bar with a lime active pill (see the reference design). */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main navigation"
      className="bottom-nav fixed z-40 mx-auto max-w-md lg:hidden"
    >
      <ul className="grid min-h-[72px] grid-cols-6 items-center gap-s-3xs rounded-panel bg-ink-card px-s-3xs py-s-2xs shadow-overlay sm:px-s-2xs">
        {NAV_ITEMS.map((item) => {
          const active = isNavActive(pathname, item.href);
          const label = item.mobileLabel ?? item.label;
          return (
            <li key={item.href} className="flex min-w-0 self-stretch">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                title={item.label}
                onClick={() => haptic('tap')}
                className="group flex w-full min-w-0 flex-col items-center justify-center gap-s-3xs rounded-tile py-s-3xs transition-transform duration-150 active:scale-95 focus-visible:outline-ring-on-dark"
              >
                <span
                  className={cn(
                    'grid h-10 w-full max-w-[56px] shrink-0 place-items-center rounded-full transition-colors duration-200',
                    active ? 'bg-primary text-on-primary' : 'text-on-ink-card-muted group-hover:text-on-ink-card',
                  )}
                >
                  <Icon icon={item.icon} size="lg" active={active} />
                </span>
                <span
                  className={cn(
                    'line-clamp-2 max-w-full break-words text-center text-micro font-bold leading-[1.15] transition-colors',
                    active ? 'text-primary' : 'text-on-ink-card-muted group-hover:text-on-ink-card',
                  )}
                >
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
