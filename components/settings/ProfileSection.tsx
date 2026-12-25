'use client';

import { useId, useState, type FormEvent } from 'react';
import { HardDrive, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import { getErrorMessage } from '@/lib/utils';
import { SettingsSection } from './SettingsSection';

/** Local profile: just the name shown in your greeting and sidebar. No account needed. */
export function ProfileSection() {
  const savedName = useSavingsStore((state) => state.profile!.displayName);
  // Re-mount the form when the saved name changes (save, reset, import) so the
  // input starts from the persisted value without a syncing effect.
  return <ProfileForm key={savedName} savedName={savedName} />;
}

function ProfileForm({ savedName }: { savedName: string }) {
  const updateProfile = useSavingsStore((state) => state.updateProfile);
  const toast = useUIStore((state) => state.toast);

  const [name, setName] = useState(savedName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const nameId = useId();

  const trimmed = name.trim();
  const nameDirty = trimmed !== savedName;
  const nameValidation =
    trimmed.length === 0 ? 'Name cannot be empty.' : trimmed.length > 60 ? 'Name must be 60 characters or fewer.' : null;

  async function handleSaveName(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!nameDirty || nameValidation || savingName) return;
    setSavingName(true);
    setNameError(null);
    try {
      await updateProfile({ displayName: trimmed });
      toast('Display name updated.', 'success');
    } catch (error) {
      setNameError(getErrorMessage(error, 'Could not update your name. Please try again.'));
    } finally {
      setSavingName(false);
    }
  }

  return (
    <SettingsSection
      id="profile"
      icon={UserRound}
      title="Profile"
      description="Just the name that cheers you on. There is no sign-in."
    >
      <form onSubmit={handleSaveName} className="flex flex-col gap-4" noValidate>
        <Field
          label="Display name"
          htmlFor={nameId}
          error={nameValidation ?? nameError}
          hint="Shown in your greeting, sidebar and backup files."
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
              autoComplete="given-name"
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

      <div className="flex items-start gap-3 rounded-2xl bg-primary-soft px-4 py-3.5 text-[13px] leading-relaxed text-primary-ink">
        <HardDrive className="mt-0.5 size-[18px] shrink-0" aria-hidden />
        <p>
          <span className="font-bold">No account, no cloud.</span> Your name, rolls, savings and settings are stored only
          in this browser on this device. Clearing your browser data removes them, so download a backup from “Your data”
          now and then.
        </p>
      </div>
    </SettingsSection>
  );
}
