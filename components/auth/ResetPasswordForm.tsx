'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, CircleCheck, Lock, ShieldCheck } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Input';
import { useAuthStore } from '@/stores/useAuthStore';
import { getErrorMessage } from '@/lib/utils';
import { PasswordInput } from './PasswordInput';

/** Choose a new password after following a reset link. */
export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const email = searchParams.get('email');
  const updatePassword = useAuthStore((state) => state.updatePassword);
  const demoMode = useAuthStore((state) => state.demoMode);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const checks = useMemo(
    () => [
      { label: 'At least 8 characters', ok: password.length >= 8 },
      { label: 'Contains a number', ok: /\d/.test(password) },
      { label: 'Contains a letter', ok: /[A-Za-z]/.test(password) },
    ],
    [password],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    const nextErrors: typeof errors = {};
    if (password.length < 8) nextErrors.password = 'Use at least 8 characters for your new password.';
    if (confirm !== password) nextErrors.confirm = 'The passwords don’t match yet.';
    setErrors(nextErrors);
    if (nextErrors.password || nextErrors.confirm) return;

    setBusy(true);
    try {
      await updatePassword(password);
      setDone(true);
    } catch (error) {
      setErrors({ form: getErrorMessage(error, 'Could not update your password. Please try again.') });
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <span className="grid size-12 place-items-center rounded-full bg-surface-2 text-ink">
            <CircleCheck className="size-5" aria-hidden />
          </span>
          <h1 className="mt-4 text-[26px] font-bold leading-tight tracking-tight text-ink">Password updated</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            You can now sign in with your new password{email ? (
              <>
                {' '}
                for <span className="font-medium text-ink">{email}</span>
              </>
            ) : null}
            .
          </p>
        </div>
        {demoMode ? (
          <Alert tone="info" title="Preview note">
            <p>
              In preview mode no real password is stored or changed — this screen shows the flow Supabase Auth will
              handle in Phase 3.
            </p>
          </Alert>
        ) : null}
        <Link href="/login" className="block">
          <Button size="lg" className="w-full">
            <ArrowLeft className="size-[18px]" aria-hidden />
            Back to sign in
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-ink">Choose a new password</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {email ? (
            <>
              For <span className="font-medium text-ink">{email}</span>.{' '}
            </>
          ) : null}
          Make it something you’ll remember — and hard for others to guess.
        </p>
      </div>

      {!demoMode ? (
        <Alert tone="info" title="Reset links arrive with Supabase Auth in Phase 3">
          <p>
            This screen is ready for the recovery session Supabase creates when a reset link is opened. Until the
            backend is connected, no password can actually be changed.
          </p>
        </Alert>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl bg-surface-2 px-4 py-3.5">
          <ShieldCheck className="mt-0.5 size-[18px] shrink-0 text-muted" aria-hidden />
          <p className="text-[13px] leading-relaxed text-muted">
            <span className="font-medium text-ink-soft">Preview mode:</span> the screen works end to end, but no password
            is actually stored in this build. Real password updates are handled by Supabase Auth in Phase 3.
          </p>
        </div>
      )}

      {errors.form ? (
        <Alert tone="danger" title="Couldn’t update your password">
          <p>{errors.form}</p>
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="New password" htmlFor="reset-password" error={errors.password}>
          <PasswordInput
            id="reset-password"
            autoComplete="new-password"
            placeholder="New password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setErrors((current) => ({ ...current, password: undefined, form: undefined }));
            }}
            leadingIcon={<Lock />}
            invalid={Boolean(errors.password)}
          />
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
            {checks.map((check) => (
              <li
                key={check.label}
                className={check.ok ? 'flex items-center gap-1.5 text-xs font-medium text-ink' : 'flex items-center gap-1.5 text-xs text-muted'}
              >
                <span
                  aria-hidden
                  className={check.ok ? 'size-1.5 rounded-full bg-accent' : 'size-1.5 rounded-full bg-border-strong'}
                />
                {check.label}
                <span className="sr-only">{check.ok ? ': met' : ': not met yet'}</span>
              </li>
            ))}
          </ul>
        </Field>

        <Field label="Confirm new password" htmlFor="reset-confirm" error={errors.confirm}>
          <PasswordInput
            id="reset-confirm"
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

        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {busy ? null : <Lock className="size-[18px]" aria-hidden />}
          {busy ? 'Updating password…' : 'Update password'}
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
