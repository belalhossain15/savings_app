'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, CircleCheck, MailCheck, Sparkles } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { sanitizeNextPath } from '@/lib/auth/next-path';
import { useAuthStore } from '@/stores/useAuthStore';
import { getErrorMessage } from '@/lib/utils';

/**
 * Landing spot for links Supabase Auth sends by email (confirmation, magic
 * link, recovery). Phase 3 will exchange the code in the URL for a session;
 * until then this screen explains the state honestly instead of pretending.
 */
export function CallbackView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = sanitizeNextPath(searchParams.get('next'));
  const status = useAuthStore((state) => state.status);
  const demoMode = useAuthStore((state) => state.demoMode);
  const signInDemo = useAuthStore((state) => state.signInDemo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'authenticated') router.replace(next);
  }, [status, next, router]);

  async function handleDemo(): Promise<void> {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await signInDemo();
      router.replace(next);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not open the demo account.'));
      setBusy(false);
    }
  }

  if (status === 'authenticated') {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center" role="status" aria-live="polite">
        <CircleCheck className="size-10 text-accent-strong" aria-hidden />
        <p className="text-sm font-semibold text-muted">You’re signed in — opening RollSave…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <span className="grid size-12 place-items-center rounded-full bg-surface-2 text-ink">
          <MailCheck className="size-5" aria-hidden />
        </span>
        <h1 className="mt-4 text-[26px] font-bold leading-tight tracking-tight text-ink">Email link</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          This is where RollSave handles confirmation and password reset links sent to your inbox.
        </p>
      </div>

      <Alert tone="info" title="Link verification arrives with Phase 3">
        <p>
          {demoMode
            ? 'Preview mode runs entirely in your browser, so there is no emailed link to verify. Once Supabase Auth is connected, opening a link like this signs you in securely.'
            : 'Supabase Auth is not connected in this build, so emailed links cannot be verified yet.'}
        </p>
      </Alert>

      {error ? (
        <Alert tone="danger" title="Couldn’t continue">
          <p>{error}</p>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-2.5">
        <Link href="/login" className="block">
          <Button size="lg" className="w-full">
            <ArrowRight className="size-[18px]" aria-hidden />
            Go to sign in
          </Button>
        </Link>
        {demoMode ? (
          <Button variant="secondary" size="lg" className="w-full" loading={busy} onClick={() => void handleDemo()}>
            {busy ? null : <Sparkles className="size-[18px]" aria-hidden />}
            Continue with the demo account
          </Button>
        ) : null}
      </div>
    </div>
  );
}
