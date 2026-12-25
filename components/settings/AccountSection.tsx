'use client';

import { useId, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, LogOut, Mail, RotateCcw, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useAuthStore } from '@/stores/useAuthStore';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import { getErrorMessage } from '@/lib/utils';
import { SettingsSection } from './SettingsSection';

/** Profile details, session actions and honest "Phase 3" placeholders. */
export function AccountSection() {
  const savedName = useSavingsStore((state) => state.profile!.displayName);
  // Re-mount the form when the saved name changes (save, reset, import) so the
  // input starts from the persisted value without a syncing effect.
  return <AccountSectionInner key={savedName} savedName={savedName} />;
}

function AccountSectionInner({ savedName }: { savedName: string }) {
  const router = useRouter();
  const profile = useSavingsStore((state) => state.profile)!;
  const updateProfile = useSavingsStore((state) => state.updateProfile);
  const resetDemoData = useSavingsStore((state) => state.resetDemoData);
  const signOut = useAuthStore((state) => state.signOut);
  const setDisplayName = useAuthStore((state) => state.setDisplayName);
  const demoMode = useAuthStore((state) => state.demoMode);
  const toast = useUIStore((state) => state.toast);

  const [name, setName] = useState(savedName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const nameId = useId();
  const emailId = useId();

  const trimmed = name.trim();
  const nameDirty = trimmed !== savedName;
  const nameValidation = trimmed.length === 0 ? 'Name cannot be empty.' : trimmed.length > 60 ? 'Name must be 60 characters or fewer.' : null;

  async function handleSaveName(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!nameDirty || nameValidation || savingName) return;
    setSavingName(true);
    setNameError(null);
    try {
      const updated = await updateProfile({ displayName: trimmed });
      setDisplayName(updated.displayName);
      toast('Display name updated.', 'success');
    } catch (error) {
      setNameError(getErrorMessage(error, 'Could not update your name. Please try again.'));
    } finally {
      setSavingName(false);
    }
  }

  async function handleResetDemo(): Promise<void> {
    if (resetting) return;
    setResetting(true);
    try {
      await resetDemoData();
      toast('Demo data reset to fresh sample history.', 'success');
      setResetOpen(false);
    } catch (error) {
      toast(getErrorMessage(error, 'Could not reset demo data. Please try again.'), 'error');
    } finally {
      setResetting(false);
    }
  }

  function handleSignOut(): void {
    signOut();
    router.replace('/login');
  }

  return (
    <SettingsSection
      id="account"
      icon={UserRound}
      title="Account"
      description="Your profile and session on this device."
    >
      <form onSubmit={handleSaveName} className="flex flex-col gap-4" noValidate>
        <Field
          label="Display name"
          htmlFor={nameId}
          error={nameValidation ?? nameError}
          hint="Shown in your greeting and sidebar."
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id={nameId}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setNameError(null);
              }}
              maxLength={60}
              autoComplete="name"
              placeholder="Your name"
              invalid={Boolean(nameValidation || nameError)}
              leadingIcon={<UserRound />}
              wrapperClassName="flex-1"
            />
            <Button type="submit" loading={savingName} disabled={!nameDirty || Boolean(nameValidation)}>
              Save name
            </Button>
          </div>
        </Field>
      </form>

      <Field label="Email address" htmlFor={emailId} hint="This is the sign-in email for your current session.">
        <Input id={emailId} value={profile.email} readOnly disabled leadingIcon={<Mail />} />
      </Field>

      <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-ink-soft">
            <ShieldCheck className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-ink">Password &amp; account deletion</p>
              <Badge tone="outline">Phase 3</Badge>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              Changing your password and permanently deleting your account are handled by Supabase Auth, which is
              connected in Phase 3. They are intentionally disabled here rather than faked.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled title="Available in Phase 3">
            <KeyRound className="size-4" aria-hidden />
            Change password
          </Button>
          <Button variant="danger-soft" size="sm" disabled title="Available in Phase 3">
            <Trash2 className="size-4" aria-hidden />
            Delete account
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5">
        <Button variant="secondary" onClick={handleSignOut}>
          <LogOut className="size-4" aria-hidden />
          Sign out
        </Button>
        {demoMode ? (
          <Button variant="secondary" onClick={() => setResetOpen(true)}>
            <RotateCcw className="size-4" aria-hidden />
            Reset demo data
          </Button>
        ) : null}
      </div>

      <Modal
        open={resetOpen}
        onClose={() => {
          if (!resetting) setResetOpen(false);
        }}
        title="Reset demo data?"
        description="Start over with fresh sample history in this browser."
        dismissible={!resetting}
        size="sm"
        icon={
          <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-warning-strong">
            <RotateCcw className="size-5" aria-hidden />
          </span>
        }
      >
        <div className="flex flex-col gap-4">
          <Alert tone="warning" title="Your changes in this preview will be lost">
            <p>
              Every roll, confirmed saving and setting you changed here is replaced with newly generated sample history.
              Your sign-in and display name stay as they are.
            </p>
          </Alert>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setResetOpen(false)} disabled={resetting}>
              Cancel
            </Button>
            <Button variant="danger" loading={resetting} onClick={() => void handleResetDemo()}>
              Reset demo data
            </Button>
          </div>
        </div>
      </Modal>
    </SettingsSection>
  );
}
