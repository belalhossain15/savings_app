'use client';

import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';

import { Globe, Info } from '@/components/ui/icons';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Field } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useBusyAction } from '@/hooks/useBusyAction';
import { TIMEZONE_OPTIONS } from '@/lib/config';
import { haptic } from '@/lib/haptics';
import { formatDateFull, formatTime, toDateKey } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import { getErrorMessage } from '@/lib/utils';
import { SettingNote, SettingsSection } from './SettingsSection';

/** Profile timezone: defines what "today" means for rolls, streaks and reminders. */
export function RegionSection() {
  const saved = useSavingsStore((state) => state.profile!.timezone);
  // Re-mount the form when the saved timezone changes (save, reset, import).
  return <RegionForm key={saved} saved={saved} />;
}

function RegionForm({ saved }: { saved: string }) {
  const updateProfile = useSavingsStore((state) => state.updateProfile);
  const toast = useUIStore((state) => state.toast);

  const [value, setValue] = useState(saved);
  const [saving, beginSaving, endSaving] = useBusyAction();
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date().toISOString());
  const selectId = useId();

  // Keep the "current time there" preview fresh.
  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date().toISOString()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const options = useMemo(() => {
    const list = TIMEZONE_OPTIONS.map((option) => ({ value: option.value, label: option.label }));
    if (!list.some((option) => option.value === saved)) {
      list.unshift({ value: saved, label: saved });
    }
    if (!list.some((option) => option.value === value)) {
      list.push({ value, label: value });
    }
    return list;
  }, [saved, value]);

  const dirty = value !== saved;
  let previewTime = '—';
  let previewDate = '';
  try {
    previewTime = formatTime(now, value);
    previewDate = formatDateFull(toDateKey(new Date(now), value));
  } catch {
    // Unknown timezone string: preview stays blank, save validation catches it.
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!dirty) return;
    if (!beginSaving()) return;
    setError(null);
    try {
      await updateProfile({ timezone: value });
      haptic('success');
      toast(`Timezone changed to ${value}.`, 'success');
    } catch (err) {
      haptic('error');
      setError(getErrorMessage(err, 'Could not update your timezone. Please try again.'));
    } finally {
      endSaving();
    }
  }

  return (
    <SettingsSection
      id="timezone"
      icon={Globe}
      title="Timezone"
      description="Sets when a new day and roll begin."
      tone="neutral"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-s-sm" noValidate>
        <Field
          label="Your timezone"
          htmlFor={selectId}
          error={error}
          hint={
            <>
              Right now it is <span className="font-semibold text-ink-soft">{previewTime}</span> on {previewDate} in{' '}
              {value}.
            </>
          }
        >
          <Select
            id={selectId}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setError(null);
            }}
            options={options}
            disabled={saving}
            wrapperClassName="sm:max-w-md"
          />
        </Field>
        <SettingNote className="flex items-start gap-s-xs">
          <Icon icon={Info} size="sm" className="mt-0.5" />
          <p>Past rolls keep the date they were made. Reminder times also use this timezone.</p>
        </SettingNote>
        <div className="flex justify-end">
          <Button type="submit" loading={saving} disabled={!dirty}>
            {saving ? 'Saving…' : 'Save timezone'}
          </Button>
        </div>
      </form>
    </SettingsSection>
  );
}
