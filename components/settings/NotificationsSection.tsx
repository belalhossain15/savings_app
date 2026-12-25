'use client';

import { useId, useMemo, useState, type FormEvent } from 'react';
import { Bell, BellRing, Info, Smartphone } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { formatTimeLabel, isValidTimeString, WEEKDAYS_SHORT } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { ReminderFrequency, UserSettings } from '@/types/domain';
import { cn, getErrorMessage } from '@/lib/utils';
import { SettingRow, SettingsSection } from './SettingsSection';

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];
const WEEKEND_DAYS = [0, 6];

const FREQUENCY_OPTIONS: Array<{ value: ReminderFrequency; label: string }> = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Weekdays (Mon–Fri)' },
  { value: 'weekends', label: 'Weekends (Sat–Sun)' },
  { value: 'custom', label: 'Custom days' },
];

function sameDays(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  return sa.every((value, index) => value === sb[index]);
}

/**
 * Reminder schedule preferences. The schedule is really saved to the profile;
 * actual push delivery is honestly marked as arriving in Phase 5.
 */
export function NotificationsSection() {
  const settings = useSavingsStore((state) => state.settings)!;
  // Re-mount the form only when the saved schedule changes (save, reset, import),
  // so edits to unrelated settings never wipe an unsaved schedule.
  const signature = [
    settings.reminderEnabled,
    settings.reminderTime,
    settings.secondaryReminderEnabled,
    settings.secondaryReminderTime ?? '',
    settings.reminderFrequency,
    [...settings.reminderDays].sort((a, b) => a - b).join(','),
  ].join('|');
  return <NotificationsForm key={signature} settings={settings} />;
}

function NotificationsForm({ settings }: { settings: UserSettings }) {
  const updateSettings = useSavingsStore((state) => state.updateSettings);
  const toast = useUIStore((state) => state.toast);

  const [enabled, setEnabled] = useState(settings.reminderEnabled);
  const [time, setTime] = useState(settings.reminderTime);
  const [secondaryEnabled, setSecondaryEnabled] = useState(settings.secondaryReminderEnabled);
  const [secondaryTime, setSecondaryTime] = useState(settings.secondaryReminderTime ?? '08:00');
  const [frequency, setFrequency] = useState<ReminderFrequency>(settings.reminderFrequency);
  const [days, setDays] = useState<number[]>([...settings.reminderDays]);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const primaryTimeId = useId();
  const secondaryTimeId = useId();
  const frequencyId = useId();

  const dirty =
    enabled !== settings.reminderEnabled ||
    time !== settings.reminderTime ||
    secondaryEnabled !== settings.secondaryReminderEnabled ||
    (settings.secondaryReminderTime ?? '08:00') !== secondaryTime ||
    frequency !== settings.reminderFrequency ||
    !sameDays(days, settings.reminderDays);

  const validationError = useMemo(() => {
    if (!isValidTimeString(time)) return 'Choose a valid reminder time.';
    if (secondaryEnabled && !isValidTimeString(secondaryTime)) return 'Choose a valid time for the second reminder.';
    if (enabled && secondaryEnabled && secondaryTime === time) {
      return 'The second reminder should be at a different time than the first.';
    }
    if (frequency === 'custom' && days.length === 0) return 'Pick at least one day for your custom schedule.';
    return null;
  }, [time, secondaryTime, secondaryEnabled, enabled, frequency, days]);

  const summary = useMemo(() => {
    if (!enabled) return 'Reminders are currently off. Turn them on and save to keep the habit rolling.';
    const dayText =
      frequency === 'daily'
        ? 'every day'
        : frequency === 'weekdays'
          ? 'on weekdays (Mon–Fri)'
          : frequency === 'weekends'
            ? 'on weekends (Sat–Sun)'
            : days.length > 0
              ? `on ${[...days].sort((a, b) => a - b).map((day) => WEEKDAYS_SHORT[day]).join(', ')}`
              : 'on the days you pick';
    const base = `At ${formatTimeLabel(time)} ${dayText}`;
    return secondaryEnabled
      ? `${base}, plus a second nudge at ${formatTimeLabel(secondaryTime)}.`
      : `${base}.`;
  }, [enabled, frequency, days, time, secondaryEnabled, secondaryTime]);

  function handleFrequency(next: ReminderFrequency): void {
    setFrequency(next);
    setSubmitError(null);
    if (next === 'daily') setDays([...ALL_DAYS]);
    else if (next === 'weekdays') setDays([...WEEKDAYS]);
    else if (next === 'weekends') setDays([...WEEKEND_DAYS]);
    // "custom" keeps the currently selected days as a starting point.
  }

  function toggleDay(day: number): void {
    setSubmitError(null);
    setDays((current) =>
      current.includes(day) ? current.filter((value) => value !== day) : [...current, day].sort((a, b) => a - b),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!dirty || validationError || saving) return;
    setSaving(true);
    setSubmitError(null);
    try {
      await updateSettings({
        reminderEnabled: enabled,
        reminderTime: time,
        secondaryReminderEnabled: secondaryEnabled,
        secondaryReminderTime: isValidTimeString(secondaryTime) ? secondaryTime : settings.secondaryReminderTime,
        reminderFrequency: frequency,
        reminderDays: [...days].sort((a, b) => a - b),
      });
      toast('Reminder schedule saved.', 'success');
    } catch (error) {
      setSubmitError(getErrorMessage(error, 'Could not save your reminder schedule. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsSection
      id="notifications"
      icon={Bell}
      title="Notifications"
      description="Choose when RollSave should nudge you. Your schedule is saved to your account right away."
      tone="warning"
    >
      {/* Honest status of real push delivery */}
      <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-ink-soft">
            <Smartphone className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-ink">Push notifications on this device</p>
              <Badge tone="outline">Phase 5</Badge>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              Real Web Push (service worker + VAPID keys + a scheduled Edge Function) is connected in Phase 5. This
              preview never sends fake notifications — your schedule below is stored and will drive real reminders once
              push is live.
            </p>
          </div>
        </div>
        <Button variant="secondary" size="sm" disabled title="Device push notifications arrive in Phase 5" className="shrink-0">
          <BellRing className="size-4" aria-hidden />
          Enable on this device
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <SettingRow
          title="Daily reminder"
          description="A gentle nudge on the days you choose, at the times below."
        >
          <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Reminder enabled" />
        </SettingRow>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Reminder time" htmlFor={primaryTimeId} hint="In your profile timezone.">
            <Input
              id={primaryTimeId}
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              disabled={!enabled}
              className="tabular-nums sm:max-w-[200px]"
            />
          </Field>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">Second reminder (optional)</span>
            <div className="flex items-center gap-2.5">
              <Switch
                checked={secondaryEnabled}
                onCheckedChange={setSecondaryEnabled}
                disabled={!enabled}
                aria-label="Second reminder enabled"
              />
              <span className="text-[13px] text-muted">{secondaryEnabled ? 'On' : 'Off'}</span>
            </div>
          </div>
        </div>

        {secondaryEnabled ? (
          <Field label="Second reminder time" htmlFor={secondaryTimeId}>
            <Input
              id={secondaryTimeId}
              type="time"
              value={secondaryTime}
              onChange={(event) => setSecondaryTime(event.target.value)}
              disabled={!enabled}
              className="tabular-nums sm:max-w-[200px]"
            />
          </Field>
        ) : null}

        <Field label="Repeat on" htmlFor={frequencyId}>
          <Select
            id={frequencyId}
            value={frequency}
            onChange={(event) => handleFrequency(event.target.value as ReminderFrequency)}
            disabled={!enabled}
            options={FREQUENCY_OPTIONS}
            wrapperClassName="sm:max-w-xs"
          />
        </Field>

        <div>
          <p className="text-sm font-medium text-ink" id="reminder-days-label">
            Days {frequency === 'custom' ? '' : '(set by the preset above)'}
          </p>
          <div role="group" aria-labelledby="reminder-days-label" className="mt-2 flex flex-wrap gap-2">
            {ALL_DAYS.map((day) => {
              const selected = days.includes(day);
              const interactive = enabled && frequency === 'custom';
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={interactive ? selected : undefined}
                  aria-label={WEEKDAYS_SHORT[day]}
                  disabled={!interactive}
                  onClick={() => toggleDay(day)}
                  className={cn(
                    'h-10 min-w-[46px] rounded-full border px-2.5 text-xs font-medium transition-colors',
                    selected
                      ? interactive
                        ? 'border-transparent bg-primary text-on-primary shadow-[0_2px_0_0_var(--edge-primary)]'
                        : 'border-transparent bg-surface-3 text-ink'
                      : 'border-border bg-transparent text-muted',
                    interactive ? 'cursor-pointer hover:border-border-strong' : 'cursor-default',
                  )}
                >
                  {WEEKDAYS_SHORT[day]}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[12.5px] text-muted">
            {frequency === 'custom'
              ? 'Tap days to switch them on or off.'
              : 'Switch “Repeat on” to Custom days to pick individual days.'}
          </p>
        </div>

        <div className="rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
          <span className="font-medium text-ink">Schedule preview: </span>
          {summary}
        </div>

        {validationError || submitError ? (
          <p role="alert" className="text-[13px] font-medium leading-snug text-danger-strong">
            {validationError ?? submitError}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          {!dirty ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted sm:mr-auto">
              <Info className="size-3.5" aria-hidden />
              {enabled ? 'Schedule saved — nothing to update.' : 'Reminders are off.'}
            </span>
          ) : null}
          <Button type="submit" loading={saving} disabled={!dirty || Boolean(validationError)}>
            Save reminder schedule
          </Button>
        </div>
      </form>
    </SettingsSection>
  );
}
