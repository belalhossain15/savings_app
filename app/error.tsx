'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { House, RefreshCw, TriangleAlert } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';

/** Route-level error boundary: something threw while rendering a page. */
export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('RollSave route error:', error);
  }, [error]);

  return (
    <div className="grid min-h-dvh place-items-center px-4 py-10">
      <main id="main-content" className="w-full max-w-md">
        <span className="grid size-12 place-items-center rounded-full bg-surface-2 text-danger-strong">
          <TriangleAlert className="size-5" aria-hidden />
        </span>
        <h1 className="mt-5 break-words text-balance text-[28px] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
          That roll didn’t land as expected
        </h1>
        <p className="mt-3 break-words text-pretty text-sm leading-relaxed text-muted">
          An unexpected error interrupted this screen. Your saved rolls and settings are untouched. Try again — and if
          it keeps happening, reload the page.
        </p>

        <Alert tone="danger" title="Error details" className="mt-5">
          <p className="break-words text-[13px]">{error.message || 'Unknown error'}</p>
          {error.digest ? <p className="mt-1 font-mono text-[11px] text-muted">Reference: {error.digest}</p> : null}
        </Alert>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Button onClick={reset} className="w-full sm:w-auto">
            <RefreshCw className="size-4" aria-hidden />
            Try again
          </Button>
          <Link href="/dashboard" className="w-full sm:w-auto">
            <Button variant="secondary" className="w-full sm:w-auto">
              <House className="size-4" aria-hidden />
              Back to dashboard
            </Button>
          </Link>
        </div>
      </main>
    </div>
  );
}
