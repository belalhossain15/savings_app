'use client';

import { useId, useMemo, useState, type FormEvent } from 'react';
import { Bell, Info, Smartphone } from '@/components/ui/icons';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Field, Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { useBusyAction } from '@/hooks/useBusyAction';
import { haptic } from '@/lib/haptics';
import { formatTimeLabel, isValidTimeString, WEEKDAYS_SHORT } from '@/lib/savings/dates';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { ReminderFrequency, UserSettings } from '@/types/domain';
import { cn, getErrorMessage } from '@/lib/utils';
import { SettingNote, SettingRow, SettingsSection } from './SettingsSection';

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
 * Reminder schedule preferences. The schedule is really saved with the profile;
 * actual notification delivery is not built yet and is labelled honestly.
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
  const [saving, beginSaving, endSaving] = useBusyAction();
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
    if (!enabled) return 'Reminders are off. Turn on and save to use this schedule.';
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
    if (!dirty || validationError) return;
    if (!beginSaving()) return;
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
      haptic('success');
      toast('Reminder schedule saved.', 'success');
    } catch (error) {
      haptic('error');
      setSubmitError(getErrorMessage(error, 'Could not save your reminder schedule. Please try again.'));
    } finally {
      endSaving();
    }
  }

  return (
    <SettingsSection
      id="notifications"
      icon={Bell}
      title="Notifications"
      description="One reminder schedule for your daily roll and 365-Day Challenge."
      tone="warning"
    >
      {/* Honest status of reminder delivery */}
      <SettingNote tone="warning" className="flex items-start gap-s-xs">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-warning-soft text-warning-strong">
          <Icon icon={Smartphone} size="lg" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-s-2xs">
            <p className="break-words text-body font-semibold text-ink">Reminders on this device</p>
            <Badge tone="warning">Not sending yet</Badge>
          </div>
          <p className="mt-s-3xs text-label leading-relaxed text-muted">
            Your schedule is saved, but this version doesn’t send notifications yet. It will work once delivery is
            added.
          </p>
        </div>
      </SettingNote>

      <form onSubmit={handleSubmit} className="flex flex-col gap-s-sm" noValidate>
        <SettingRow
          title="Daily reminder"
          description="Shared by the daily roll and 365-Day Challenge."
        >
          <Switch
            checked={enabled}
            onCheckedChange={(next) => {
              setEnabled(next);
              setSubmitError(null);
            }}
            disabled={saving}
            aria-label="Reminder enabled"
          />
        </SettingRow>

        <div className="grid grid-cols-1 gap-s-sm sm:grid-cols-2">
          <Field label="Reminder time" htmlFor={primaryTimeId} hint="In your profile timezone.">
            <Input
              id={primaryTimeId}
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              disabled={!enabled || saving}
              className="numeric sm:max-w-[200px]"
            />
          </Field>

          <div className="flex flex-col gap-s-2xs">
            <span className="break-words text-body font-semibold text-ink">Second reminder (optional)</span>
            <div className="flex items-center gap-s-xs">
              <Switch
                checked={secondaryEnabled}
                onCheckedChange={(next) => {
                  setSecondaryEnabled(next);
                  setSubmitError(null);
                }}
                disabled={!enabled || saving}
                aria-label="Second reminder enabled"
              />
              <span className="text-label text-muted">{secondaryEnabled ? 'On' : 'Off'}</span>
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
              disabled={!enabled || saving}
              className="numeric sm:max-w-[200px]"
            />
          </Field>
        ) : null}

        <Field label="Repeat on" htmlFor={frequencyId}>
          <Select
            id={frequencyId}
            value={frequency}
            onChange={(event) => handleFrequency(event.target.value as ReminderFrequency)}
            disabled={!enabled || saving}
            options={FREQUENCY_OPTIONS}
            wrapperClassName="sm:max-w-xs"
          />
        </Field>

        <div>
          <p className="break-words text-body font-semibold text-ink" id="reminder-days-label">
            Days {frequency === 'custom' ? '' : '(from preset)'}
          </p>
          <div role="group" aria-labelledby="reminder-days-label" className="mt-s-2xs flex flex-wrap gap-s-2xs">
            {ALL_DAYS.map((day) => {
              const selected = days.includes(day);
              const interactive = enabled && frequency === 'custom';
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={interactive ? selected : undefined}
                  aria-label={WEEKDAYS_SHORT[day]}
                  disabled={!interactive || saving}
                  onClick={() => toggleDay(day)}
                  className={cn(
                    'min-h-11 min-w-12 rounded-full border px-s-xs py-s-2xs text-caption font-medium leading-tight transition-[background-color,border-color,color,transform] duration-150',
                    selected
                      ? interactive
                        ? 'border-transparent bg-primary text-on-primary shadow-[0_2px_0_0_var(--edge-primary)]'
                        : 'border-transparent bg-surface-3 text-ink'
                      : 'border-border-control bg-transparent text-muted',
                    interactive ? 'cursor-pointer hover:border-ink enabled:active:scale-95' : 'cursor-default',
                    saving ? 'opacity-60' : '',
                  )}
                >
                  {WEEKDAYS_SHORT[day]}
                </button>
              );
            })}
          </div>
          <p className="mt-s-2xs text-caption text-muted">
            {frequency === 'custom'
              ? 'Tap days to switch them on or off.'
              : 'Choose Custom days to pick individual days.'}
          </p>
        </div>

        <SettingNote className="text-ink-soft">
          <span className="font-medium text-ink">Schedule preview: </span>
          {summary}
        </SettingNote>

        {validationError || submitError ? (
          <p role="alert" className="text-label font-medium leading-snug text-danger-strong">
            {validationError ?? submitError}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-s-2xs sm:flex-row sm:items-center sm:justify-end">
          {!dirty ? (
            <span className="inline-flex items-start gap-s-2xs text-caption font-medium leading-snug text-muted sm:me-auto">
              <Icon icon={Info} size="xs" className="mt-0.5" />
              {enabled ? 'Schedule saved — nothing to update.' : 'Reminders are off.'}
            </span>
          ) : null}
          <Button type="submit" loading={saving} disabled={!dirty || Boolean(validationError)}>
            {saving ? 'Saving…' : 'Save schedule'}
          </Button>
        </div>
      </form>
    </SettingsSection>
  );
}
