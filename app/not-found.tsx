import Link from 'next/link';
import { Dices, House } from '@/components/ui/icons';
import { buttonClassName } from '@/components/ui/button-styles';
import { Icon } from '@/components/ui/Icon';
import { LogoMark } from '@/components/ui/Logo';

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-s-sm py-s-xl">
      <main id="main-content" className="w-full max-w-md text-center">
        <LogoMark className="mx-auto size-12" />
        <p className="mt-s-md text-label font-semibold uppercase tracking-[0.08em] text-muted">Error 404</p>
        <h1 className="mt-s-2xs break-words text-balance text-heading-lg font-extrabold tracking-[-0.03em] text-ink">
          This page rolled off the table
        </h1>
        <p className="mx-auto mt-s-xs max-w-sm break-words text-pretty text-body leading-relaxed text-muted">
          This page doesn’t exist or has moved. Let’s get you back to something useful.
        </p>
        <div className="mt-s-lg flex flex-col justify-center gap-s-xs sm:flex-row">
          <Link href="/" className={buttonClassName({ className: 'w-full sm:w-auto' })}>
            <Icon icon={Dices} size="sm" />
            Open RollSave
          </Link>
          <Link href="/dashboard" className={buttonClassName({ variant: 'secondary', className: 'w-full sm:w-auto' })}>
            <Icon icon={House} size="sm" />
            Go to dashboard
          </Link>
        </div>
        <p className="mt-s-md text-caption text-muted">Tip: today’s roll is waiting on the dashboard.</p>
      </main>
    </div>
  );
}
