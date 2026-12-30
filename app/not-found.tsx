import Link from 'next/link';
import { Dices, House } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { LogoMark } from '@/components/ui/Logo';

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-4 py-10">
      <main id="main-content" className="w-full max-w-md text-center">
        <LogoMark className="mx-auto size-12" />
        <p className="mt-6 text-sm text-muted">Error 404</p>
        <h1 className="mt-2 break-words text-balance text-[28px] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
          This page rolled off the table
        </h1>
        <p className="mx-auto mt-3 max-w-sm break-words text-pretty text-sm leading-relaxed text-muted">
          This page doesn’t exist or has moved. Let’s get you back to something useful.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
          <Link href="/">
            <Button className="w-full sm:w-auto">
              <House className="size-4" aria-hidden />
              Open RollSave
            </Button>
          </Link>
          <Link href="/dashboard">
            <Button variant="secondary" className="w-full sm:w-auto">
              <Dices className="size-4" aria-hidden />
              Go to dashboard
            </Button>
          </Link>
        </div>
        <p className="mt-6 text-xs text-muted">Tip: today’s roll is waiting on the dashboard.</p>
      </main>
    </div>
  );
}
