'use client';

import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';

import { Globe, Info } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { TIMEZONE_OPTIONS } from '@/lib/config';
import { formatDateFull, formatTime, toDateKey } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import { getErrorMessage } from '@/lib/utils';
import { SettingsSection } from './SettingsSection';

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
  const [saving, setSaving] = useState(false);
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
    if (!dirty || saving) return;
    setSaving(true);
    setError(null);
    try {
      await updateProfile({ timezone: value });
      toast(`Timezone changed to ${value}.`, 'success');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update your timezone. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsSection
      id="timezone"
      icon={Globe}
      title="Timezone"
      description="Your timezone decides when a new day (and a new roll) begins."
      tone="neutral"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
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
            wrapperClassName="sm:max-w-md"
          />
        </Field>
        <div className="flex items-start gap-2.5 rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-muted">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            Rolls are tied to calendar dates, so changing timezone keeps every past roll on the date it was made. Your
            reminder times are also interpreted in this timezone.
          </p>
        </div>
        <div className="flex justify-end">
          <Button type="submit" loading={saving} disabled={!dirty}>
            Save timezone
          </Button>
        </div>
      </form>
    </SettingsSection>
  );
}
