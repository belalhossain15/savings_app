'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, KeyRound, Mail, MailCheck } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { isValidEmail } from '@/lib/auth/demo-auth';
import { useAuthStore } from '@/stores/useAuthStore';
import { getErrorMessage } from '@/lib/utils';

/** Request a password reset link. In preview mode nothing is actually emailed. */
export function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const sendPasswordReset = useAuthStore((state) => state.sendPasswordReset);
  const demoMode = useAuthStore((state) => state.demoMode);

  const [email, setEmail] = useState(() => searchParams.get('email') ?? '');
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    if (!isValidEmail(email)) {
      setError('Enter the email address you signed up with.');
      return;
    }
    setError(null);
    setFormError(null);
    setBusy(true);
    try {
      await sendPasswordReset(email.trim().toLowerCase());
      setSentTo(email.trim().toLowerCase());
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not start the password reset. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <span className="grid size-12 place-items-center rounded-full bg-surface-2 text-ink">
            <MailCheck className="size-5" aria-hidden />
          </span>
          <h1 className="mt-4 text-[26px] font-bold leading-tight tracking-tight text-ink">Check your inbox</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            If an account exists for <span className="font-medium text-ink">{sentTo}</span>, a password reset link is on its
            way.
          </p>
        </div>

        {demoMode ? (
          <Alert tone="info" title="Preview mode: no email was actually sent">
            <p>
              Sending real reset emails needs Supabase Auth, which is connected in Phase 3. You can still preview the
              “choose a new password” screen right now.
            </p>
          </Alert>
        ) : null}

        <div className="flex flex-col gap-2.5">
          {demoMode ? (
            <Link href={`/reset-password?email=${encodeURIComponent(sentTo)}`} className="block">
              <Button size="lg" className="w-full">
                <KeyRound className="size-[18px]" aria-hidden />
                Continue to set a new password
              </Button>
            </Link>
          ) : null}
          <Link href="/login" className="block">
            <Button variant="secondary" size="lg" className="w-full">
              <ArrowLeft className="size-[18px]" aria-hidden />
              Back to sign in
            </Button>
          </Link>
        </div>

        <p className="text-center text-[13px] text-muted">
          Wrong address?{' '}
          <button
            type="button"
            onClick={() => {
              setSentTo(null);
            }}
            className="rounded-lg font-medium text-ink underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            Try a different email
          </button>
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-ink">Let’s get you back in</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Enter the email you use for RollSave and we’ll send you a secure link to choose a new password.
        </p>
      </div>

      {!demoMode ? (
        <Alert tone="info" title="Password reset emails arrive in Phase 3">
          <p>
            Cloud authentication isn’t connected in this build, so reset emails can’t be sent yet. The form below shows
            the validation that will be used.
          </p>
        </Alert>
      ) : null}

      {formError ? (
        <Alert tone="danger" title="Couldn’t send the reset link">
          <p>{formError}</p>
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Email address" htmlFor="forgot-email" error={error}>
          <Input
            id="forgot-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError(null);
              setFormError(null);
            }}
            leadingIcon={<Mail />}
            invalid={Boolean(error)}
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {busy ? null : <MailCheck className="size-[18px]" aria-hidden />}
          {busy ? 'Preparing your link…' : 'Send reset link'}
        </Button>
      </form>

      <Link
        href="/login"
        className="mx-auto inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-muted underline-offset-2 hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to sign in
      </Link>
    </div>
  );
}
