'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, LogIn, Mail, Sparkles } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { LogoMark } from '@/components/ui/Logo';
import { DEMO_ACCOUNT, isValidEmail } from '@/lib/auth/demo-auth';
import { sanitizeNextPath } from '@/lib/auth/next-path';
import { BACKEND_PENDING_MESSAGE, useAuthStore } from '@/stores/useAuthStore';
import { getErrorMessage } from '@/lib/utils';
import { PasswordInput } from './PasswordInput';

interface FormErrors {
  email?: string;
  password?: string;
  form?: string;
}

/** Email + password sign in with a one-click demo account in preview mode. */
export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = sanitizeNextPath(searchParams.get('next'));
  const nextQuery = next === '/dashboard' ? '' : `?next=${encodeURIComponent(next)}`;

  const status = useAuthStore((state) => state.status);
  const demoMode = useAuthStore((state) => state.demoMode);
  const signIn = useAuthStore((state) => state.signIn);
  const signInDemo = useAuthStore((state) => state.signInDemo);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  useEffect(() => {
    if (status === 'authenticated') router.replace(next);
  }, [status, next, router]);

  if (status === 'authenticated') {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center" role="status" aria-live="polite">
        <LogoMark className="size-12" />
        <p className="text-sm font-semibold text-muted">You’re signed in — opening RollSave…</p>
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy || demoBusy) return;
    const nextErrors: FormErrors = {};
    if (!isValidEmail(email)) nextErrors.email = 'Enter a valid email address.';
    if (password.length < 6) nextErrors.password = 'Password must be at least 6 characters.';
    setErrors(nextErrors);
    if (nextErrors.email || nextErrors.password) return;

    setBusy(true);
    try {
      await signIn(email, password);
      router.replace(next);
    } catch (error) {
      setErrors({ form: getErrorMessage(error, 'Could not sign you in. Please try again.') });
      setBusy(false);
    }
  }

  async function handleDemo(): Promise<void> {
    if (busy || demoBusy) return;
    setErrors({});
    setDemoBusy(true);
    try {
      await signInDemo();
      router.replace(next);
    } catch (error) {
      setErrors({ form: getErrorMessage(error, 'Could not open the demo account.') });
      setDemoBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-ink">Welcome back</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">Sign in to roll today’s dice and keep your streak going.</p>
      </div>

      {demoMode ? (
        <div className="rounded-[24px] bg-surface-2 p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-ink">
              <Sparkles className="size-[18px]" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Just looking around?</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                Play with months of sample savings. Stored only in this browser.
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <code className="truncate rounded-full bg-surface px-3 py-1.5 text-xs text-ink-soft">
              {DEMO_ACCOUNT.email} · {DEMO_ACCOUNT.password}
            </code>
            <Button variant="primary" size="sm" loading={demoBusy} disabled={busy} onClick={() => void handleDemo()}>
              {demoBusy ? null : <Sparkles className="size-4" aria-hidden />}
              Try demo
            </Button>
          </div>
        </div>
      ) : (
        <Alert tone="info" title="Cloud sign-in isn’t connected yet">
          <p>{BACKEND_PENDING_MESSAGE}</p>
        </Alert>
      )}

      {errors.form ? (
        <Alert tone="danger" title="Couldn’t sign you in">
          <p>{errors.form}</p>
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Email address" htmlFor="login-email" error={errors.email}>
          <Input
            id="login-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setErrors((current) => ({ ...current, email: undefined, form: undefined }));
            }}
            leadingIcon={<Mail />}
            invalid={Boolean(errors.email)}
          />
        </Field>

        <Field
          label="Password"
          htmlFor="login-password"
          error={errors.password}
          action={
            <Link
              href={`/forgot-password${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ''}`}
              className="rounded-lg text-[13px] font-medium text-muted underline-offset-2 hover:text-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              Forgot password?
            </Link>
          }
        >
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setErrors((current) => ({ ...current, password: undefined, form: undefined }));
            }}
            leadingIcon={<Lock />}
            invalid={Boolean(errors.password)}
          />
        </Field>

        <Button type="submit" size="lg" className="mt-1 w-full" loading={busy} disabled={demoBusy}>
          {busy ? null : <LogIn className="size-[18px]" aria-hidden />}
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      <p className="text-center text-sm text-muted">
        New to RollSave?{' '}
        <Link
          href={`/register${nextQuery}`}
          className="rounded-lg font-medium text-ink underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          Create a free account
        </Link>
      </p>

      {demoMode ? (
        <p className="rounded-2xl bg-surface-2 px-4 py-3 text-center text-xs leading-relaxed text-muted">
          Preview build — accounts and data live only in this browser. Cloud sign-in isn’t connected yet.
        </p>
      ) : null}
    </div>
  );
}
