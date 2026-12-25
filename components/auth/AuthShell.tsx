import type { ReactNode } from 'react';
import Link from 'next/link';
import { Logo } from '@/components/ui/Logo';

/** Calm, centered app-style frame shared by the login, register and password screens. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <div className="app-bg" aria-hidden>
        <div className="app-bg__dots" />
      </div>

      <div className="relative z-10 flex min-h-dvh flex-col">
        <header className="flex justify-center px-5 pb-2 pt-[calc(env(safe-area-inset-top)+28px)]">
          <Link
            href="/"
            aria-label="RollSave"
            className="inline-flex items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <Logo markClassName="size-11" wordClassName="text-[21px]" />
          </Link>
        </header>

        <main
          id="main-content"
          className="flex flex-1 items-start justify-center px-4 pb-8 pt-5 sm:items-center sm:pt-6"
        >
          <div className="page-enter card-3d w-full max-w-[420px] rounded-[30px] border border-border bg-surface p-6 sm:p-8">
            {children}
          </div>
        </main>

        <footer className="px-4 pb-[calc(env(safe-area-inset-bottom)+18px)] text-center text-[11.5px] font-medium text-muted">
          RollSave · Roll. Save. Repeat.
        </footer>
      </div>
    </div>
  );
}
