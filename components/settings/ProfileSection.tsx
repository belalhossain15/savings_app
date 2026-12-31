'use client';

import { useId, useState, type FormEvent } from 'react';
import { HardDrive, UserRound } from '@/components/ui/icons';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Field, Input } from '@/components/ui/Input';
import { useBusyAction } from '@/hooks/useBusyAction';
import { haptic } from '@/lib/haptics';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import { getErrorMessage } from '@/lib/utils';
import { SettingNote, SettingsSection } from './SettingsSection';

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
  const [savingName, beginSavingName, endSavingName] = useBusyAction();
  const nameId = useId();

  const trimmed = name.trim();
  const nameDirty = trimmed !== savedName;
  const nameValidation =
    trimmed.length === 0 ? 'Name cannot be empty.' : trimmed.length > 60 ? 'Name must be 60 characters or fewer.' : null;

  async function handleSaveName(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!nameDirty || nameValidation) return;
    if (!beginSavingName()) return;
    setNameError(null);
    try {
      await updateProfile({ displayName: trimmed });
      haptic('success');
      toast('Display name updated.', 'success');
    } catch (error) {
      haptic('error');
      setNameError(getErrorMessage(error, 'Could not update your name. Please try again.'));
    } finally {
      endSavingName();
    }
  }

  return (
    <SettingsSection
      id="profile"
      icon={UserRound}
      title="Profile"
      description="Name shown in your greeting and sidebar. No sign-in."
    >
      <form onSubmit={handleSaveName} className="flex flex-col gap-s-sm" noValidate>
        <Field
          label="Display name"
          htmlFor={nameId}
          error={nameValidation ?? nameError}
          hint="Shown in your greeting, sidebar and backup files."
        >
          <div className="flex flex-col gap-s-2xs sm:flex-row">
            <Input
              id={nameId}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setNameError(null);
              }}
              maxLength={60}
              autoComplete="given-name"
              autoCapitalize="words"
              enterKeyHint="done"
              placeholder="Your name"
              invalid={Boolean(nameValidation || nameError)}
              disabled={savingName}
              leadingIcon={<Icon icon={UserRound} size="md" />}
              wrapperClassName="flex-1"
            />
            <Button type="submit" loading={savingName} disabled={!nameDirty || Boolean(nameValidation)}>
              {savingName ? 'Saving…' : 'Save name'}
            </Button>
          </div>
        </Field>
      </form>

      <SettingNote tone="primary" className="flex items-start gap-s-xs">
        <Icon icon={HardDrive} size="md" className="mt-0.5" />
        <p>
          <span className="font-bold">No account, no cloud.</span> Your data stays in this app on this device. Clearing
          app or site data erases it — download a backup from “Your data” regularly.
        </p>
      </SettingNote>
    </SettingsSection>
  );
}
