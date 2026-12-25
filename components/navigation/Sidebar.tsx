'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { InstallIconButton } from '@/components/pwa/InstallControls';
import { IconButton } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { useAuthStore } from '@/stores/useAuthStore';
import { cn, initials } from '@/lib/utils';
import { NAV_ITEMS, isNavActive } from './nav-items';
import { ThemeToggle } from './ThemeToggle';

/** Desktop sidebar navigation. */
export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const demoMode = useAuthStore((state) => state.demoMode);
  const signOut = useAuthStore((state) => state.signOut);

  return (
    <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-border bg-bg px-4 py-6 lg:flex">
      <Link href="/dashboard" aria-label="RollSave dashboard" className="flex items-center gap-2 rounded-2xl px-2 py-1">
        <Logo />
        {demoMode ? (
          <span
            className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted"
            title="Demo preview: data is stored only in this browser."
          >
            Demo
          </span>
        ) : null}
      </Link>

      <nav aria-label="Main navigation" className="mt-8 flex flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const active = isNavActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition-all duration-200',
                active
                  ? 'bg-primary text-on-primary shadow-[0_3px_0_0_var(--edge-primary)]'
                  : 'text-muted hover:bg-surface-2 hover:text-ink',
              )}
            >
              <Icon className="size-[18px] shrink-0" aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        <div className="rounded-[22px] border border-border bg-surface p-3">
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary text-sm font-bold text-on-primary shadow-[0_3px_0_0_var(--edge-primary)]"
            >
              {initials(user?.displayName ?? 'Saver')}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold leading-tight text-ink">{user?.displayName ?? 'Saver'}</p>
              <p className="mt-0.5 truncate text-xs text-muted">{user?.email ?? ''}</p>
            </div>
            <IconButton
              label="Sign out"
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                signOut();
                router.replace('/login');
              }}
            >
              <LogOut className="size-[18px]" aria-hidden />
            </IconButton>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
            <span className="text-xs font-semibold text-muted">Appearance</span>
            <div className="flex items-center gap-1.5">
              <InstallIconButton />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
