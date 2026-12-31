'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { CircleAlert, House, RefreshCw } from '@/components/ui/icons';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { buttonClassName } from '@/components/ui/button-styles';
import { Icon } from '@/components/ui/Icon';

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
    <div className="grid min-h-dvh place-items-center px-s-sm py-s-xl">
      <main id="main-content" className="w-full max-w-md">
        <span className="grid size-12 place-items-center rounded-full bg-surface-2 text-danger-strong">
          <Icon icon={CircleAlert} size="lg" />
        </span>
        <h1 className="mt-s-md break-words text-balance text-heading-lg font-extrabold tracking-[-0.03em] text-ink">
          That roll didn’t land as expected
        </h1>
        <p className="mt-s-xs break-words text-pretty text-body leading-relaxed text-muted">
          Your saved rolls and settings are safe. Try again, or reload the page if this keeps happening.
        </p>

        <Alert tone="danger" title="Error details" className="mt-s-md">
          <p className="break-words text-label">{error.message || 'Unknown error'}</p>
          {error.digest ? <p className="mt-s-3xs font-mono text-micro text-muted">Reference: {error.digest}</p> : null}
        </Alert>

        <div className="mt-s-md flex flex-col gap-s-xs sm:flex-row">
          <Button onClick={reset} className="w-full sm:w-auto">
            <Icon icon={RefreshCw} size="sm" />
            Try again
          </Button>
          <Link
            href="/dashboard"
            className={buttonClassName({
              variant: 'secondary',
              className: 'w-full sm:w-auto',
            })}
          >
            <Icon icon={House} size="sm" />
            Back to dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
