'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, Mail, UserPlus, UserRound } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { LogoMark } from '@/components/ui/Logo';
import { isValidEmail } from '@/lib/auth/demo-auth';
import { sanitizeNextPath } from '@/lib/auth/next-path';
import { BACKEND_PENDING_MESSAGE, useAuthStore } from '@/stores/useAuthStore';
import { cn, getErrorMessage } from '@/lib/utils';
import { PasswordInput } from './PasswordInput';

interface FormErrors {
  name?: string;
  email?: string;
  password?: string;
  confirm?: string;
  form?: string;
}

const STRENGTH_LABELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'] as const;
const STRENGTH_COLORS = ['bg-surface-3', 'bg-danger', 'bg-warning', 'bg-primary', 'bg-accent'] as const;

function passwordStrength(password: string): number {
  if (password.length < 8) return 0;
  let score = 1;
  if (password.length >= 12) score += 1;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (classes >= 2) score += 1;
  if (classes >= 3) score += 1;
  return Math.min(score, 4);
}

/** Create an account (demo-mode: stored locally, any valid email works). */
export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = sanitizeNextPath(searchParams.get('next'));
  const nextQuery = next === '/dashboard' ? '' : `?next=${encodeURIComponent(next)}`;

  const status = useAuthStore((state) => state.status);
  const demoMode = useAuthStore((state) => state.demoMode);
  const signUp = useAuthStore((state) => state.signUp);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === 'authenticated') router.replace(next);
  }, [status, next, router]);

  const strength = useMemo(() => passwordStrength(password), [password]);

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
    if (busy) return;
    const nextErrors: FormErrors = {};
    if (name.trim().length === 0) nextErrors.name = 'Tell us what to call you.';
    else if (name.trim().length > 60) nextErrors.name = 'Name must be 60 characters or fewer.';
    if (!isValidEmail(email)) nextErrors.email = 'Enter a valid email address.';
    if (password.length < 8) nextErrors.password = 'Use at least 8 characters for your password.';
    if (confirm !== password) nextErrors.confirm = 'The passwords don’t match yet.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      await signUp(name, email, password);
      router.replace(next);
    } catch (error) {
      setErrors({ form: getErrorMessage(error, 'Could not create your account. Please try again.') });
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-ink">Create your account</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          One tap a day is all it takes. Your fresh history starts today.
        </p>
      </div>

      {!demoMode ? (
        <Alert tone="info" title="Cloud sign-up isn’t connected yet">
          <p>{BACKEND_PENDING_MESSAGE}</p>
        </Alert>
      ) : (
        <p className="rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-muted">
          <span className="font-medium text-ink-soft">Preview mode:</span> any valid email works and the account stays in
          this browser only.
        </p>
      )}

      {errors.form ? (
        <Alert tone="danger" title="Couldn’t create your account">
          <p>{errors.form}</p>
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Display name" htmlFor="register-name" error={errors.name}>
          <Input
            id="register-name"
            autoComplete="name"
            placeholder="e.g. Ayesha Rahman"
            value={name}
            maxLength={60}
            onChange={(event) => {
              setName(event.target.value);
              setErrors((current) => ({ ...current, name: undefined, form: undefined }));
            }}
            leadingIcon={<UserRound />}
            invalid={Boolean(errors.name)}
          />
        </Field>

        <Field label="Email address" htmlFor="register-email" error={errors.email}>
          <Input
            id="register-email"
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
          htmlFor="register-password"
          error={errors.password}
          hint="At least 8 characters. Mix letters, numbers and a symbol for a stronger password."
        >
          <PasswordInput
            id="register-password"
            autoComplete="new-password"
            placeholder="Create a password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setErrors((current) => ({ ...current, password: undefined, form: undefined }));
            }}
            leadingIcon={<Lock />}
            invalid={Boolean(errors.password)}
          />
          {password.length > 0 ? (
            <div className="mt-2" aria-live="polite">
              <div className="flex gap-1.5">
                {[0, 1, 2, 3].map((index) => (
                  <span
                    key={index}
                    className={cn(
                      'h-1.5 flex-1 rounded-full transition-colors',
                      index < strength ? STRENGTH_COLORS[strength] : 'bg-surface-3',
                    )}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted">
                Password strength: <span className="text-ink-soft">{STRENGTH_LABELS[strength]}</span>
              </p>
            </div>
          ) : null}
        </Field>

        <Field label="Confirm password" htmlFor="register-confirm" error={errors.confirm}>
          <PasswordInput
            id="register-confirm"
            autoComplete="new-password"
            placeholder="Type it once more"
            value={confirm}
            onChange={(event) => {
              setConfirm(event.target.value);
              setErrors((current) => ({ ...current, confirm: undefined, form: undefined }));
            }}
            leadingIcon={<Lock />}
            invalid={Boolean(errors.confirm)}
          />
        </Field>

        <Button type="submit" size="lg" className="mt-1 w-full" loading={busy}>
          {busy ? null : <UserPlus className="size-[18px]" aria-hidden />}
          {busy ? 'Creating your account…' : 'Create account'}
        </Button>
      </form>

      <p className="text-center text-sm text-muted">
        Already have an account?{' '}
        <Link
          href={`/login${nextQuery}`}
          className="rounded-lg font-medium text-ink underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          Sign in instead
        </Link>
      </p>
    </div>
  );
}
