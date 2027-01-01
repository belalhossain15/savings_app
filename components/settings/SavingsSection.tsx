'use client';

import { useId, useState, type FormEvent } from 'react';
import { Coins, Info } from '@/components/ui/icons';
import { DiceGlyph } from '@/components/dice/DiceGlyph';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Field, Input } from '@/components/ui/Input';
import { useBusyAction } from '@/hooks/useBusyAction';
import { MAX_MULTIPLIER_MINOR, MIN_MULTIPLIER_MINOR } from '@/lib/config';
import { haptic } from '@/lib/haptics';
import { formatBDT, minorToInput, parseBDT } from '@/lib/savings/currency';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import { DICE_VALUES } from '@/types/domain';
import { getErrorMessage } from '@/lib/utils';
import { SettingNote, SettingsSection } from './SettingsSection';

/** Savings multiplier with a live "what each roll is worth" preview. */
export function SavingsSection() {
  const savedMinor = useSavingsStore((state) => state.settings!.savingsMultiplierMinor);
  // Re-mount the form whenever the persisted value changes (save, reset, import)
  // so the input always starts in sync without a syncing effect.
  return <SavingsForm key={savedMinor} savedMinor={savedMinor} />;
}

function SavingsForm({ savedMinor }: { savedMinor: number }) {
  const updateSettings = useSavingsStore((state) => state.updateSettings);
  const toast = useUIStore((state) => state.toast);

  const [value, setValue] = useState(() => minorToInput(savedMinor));
  const [saving, beginSaving, endSaving] = useBusyAction();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const inputId = useId();

  const parsed = parseBDT(value);
  const minor = parsed.ok ? parsed.minor : null;
  const inRange = minor !== null && minor >= MIN_MULTIPLIER_MINOR && minor <= MAX_MULTIPLIER_MINOR;
  const validationError = !parsed.ok
    ? value.trim() === ''
      ? 'Enter a multiplier amount.'
      : parsed.error
    : minor! < MIN_MULTIPLIER_MINOR
      ? `The multiplier must be at least ${formatBDT(MIN_MULTIPLIER_MINOR)}.`
      : minor! > MAX_MULTIPLIER_MINOR
        ? `The multiplier cannot be more than ${formatBDT(MAX_MULTIPLIER_MINOR)}.`
        : null;
  const dirty = inRange && minor !== savedMinor;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const check = parseBDT(value);
    if (!check.ok) return;
    if (check.minor < MIN_MULTIPLIER_MINOR || check.minor > MAX_MULTIPLIER_MINOR) return;
    if (check.minor === savedMinor) return;
    if (!beginSaving()) return;
    setSubmitError(null);
    try {
      const updated = await updateSettings({ savingsMultiplierMinor: check.minor });
      haptic('success');
      toast(`Multiplier updated to ${formatBDT(updated.savingsMultiplierMinor)}.`, 'success');
    } catch (error) {
      haptic('error');
      setSubmitError(getErrorMessage(error, 'Could not update the multiplier. Please try again.'));
    } finally {
      endSaving();
    }
  }

  return (
    <SettingsSection
      id="savings"
      icon={Coins}
      title="Savings multiplier"
      description="Multiplies each dice roll to set your daily savings target."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-s-md" noValidate>
        <Field
          label="Multiplier (BDT)"
          htmlFor={inputId}
          error={validationError ?? submitError}
          hint={
            <>
              Between {formatBDT(MIN_MULTIPLIER_MINOR)} and {formatBDT(MAX_MULTIPLIER_MINOR)}. Currently saved:{' '}
              <span className="font-semibold text-ink-soft numeric">{formatBDT(savedMinor)}</span>.
            </>
          }
        >
          <Input
            id={inputId}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setSubmitError(null);
            }}
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="10"
            invalid={Boolean(validationError || submitError)}
            disabled={saving}
            leadingIcon={<span className="text-input font-bold text-ink-soft">৳</span>}
            className="pe-[min(7rem,52%)]"
            trailing={
              <Button type="submit" size="sm" loading={saving} disabled={!dirty || saving} className="me-s-3xs">
                {saving ? 'Saving…' : 'Save'}
              </Button>
            }
          />
        </Field>

        <div>
          <p className="break-words text-body font-semibold text-ink">Roll values at this multiplier</p>
          <p className="mt-s-2xs text-label text-muted">Dice roll × multiplier = target amount</p>
          <ul className="mt-s-xs grid grid-cols-3 gap-s-2xs sm:grid-cols-6">
            {DICE_VALUES.map((dice) => (
              <li
                key={dice}
                className="flex flex-col items-center gap-s-2xs rounded-tile bg-surface-2 px-s-2xs py-s-xs text-center"
              >
                <DiceGlyph value={dice} className="size-8" />
                <span className="text-micro text-muted">Roll {dice}</span>
                <span className="text-label font-semibold tracking-tight text-ink numeric">
                  {inRange && minor !== null ? formatBDT(dice * minor) : '—'}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <SettingNote className="flex items-start gap-s-xs">
          <Icon icon={Info} size="sm" className="mt-0.5" />
          <p>
            Changes apply to <span className="font-semibold text-ink-soft">future rolls</span> only. Past rolls keep the
            target they were created with.
          </p>
        </SettingNote>
      </form>
    </SettingsSection>
  );
}
