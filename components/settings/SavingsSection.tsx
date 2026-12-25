'use client';

import { useId, useState, type FormEvent } from 'react';
import { Coins, Info } from 'lucide-react';
import { DiceGlyph } from '@/components/dice/DiceGlyph';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { MAX_MULTIPLIER_MINOR, MIN_MULTIPLIER_MINOR } from '@/lib/config';
import { formatBDT, minorToInput, parseBDT } from '@/lib/savings/currency';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import { DICE_VALUES } from '@/types/domain';
import { getErrorMessage } from '@/lib/utils';
import { SettingsSection } from './SettingsSection';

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
  const [saving, setSaving] = useState(false);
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
    setSaving(true);
    setSubmitError(null);
    try {
      const updated = await updateSettings({ savingsMultiplierMinor: check.minor });
      toast(`Multiplier updated to ${formatBDT(updated.savingsMultiplierMinor)}.`, 'success');
    } catch (error) {
      setSubmitError(getErrorMessage(error, 'Could not update the multiplier. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsSection
      id="savings"
      icon={Coins}
      title="Savings multiplier"
      description="Each roll is multiplied by this amount (in BDT) to set your daily savings target."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <Field
          label="Multiplier (BDT)"
          htmlFor={inputId}
          error={validationError ?? submitError}
          hint={
            <>
              Between {formatBDT(MIN_MULTIPLIER_MINOR)} and {formatBDT(MAX_MULTIPLIER_MINOR)}. Currently saved:{' '}
              <span className="font-semibold text-ink-soft">{formatBDT(savedMinor)}</span>.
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
            autoComplete="off"
            placeholder="10"
            invalid={Boolean(validationError || submitError)}
            leadingIcon={<span className="text-[15px] font-bold text-ink-soft">৳</span>}
            className="pr-28"
            trailing={
              <Button type="submit" size="sm" loading={saving} disabled={!dirty} className="mr-0.5">
                {saving ? null : 'Save'}
              </Button>
            }
          />
        </Field>

        <div>
          <p className="text-sm font-medium text-ink">What each roll would be worth</p>
          <p className="mt-0.5 text-[13px] text-muted">Dice roll × multiplier = target amount</p>
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {DICE_VALUES.map((dice) => (
              <li
                key={dice}
                className="flex flex-col items-center gap-1.5 rounded-2xl bg-surface-2 px-2 py-3 text-center"
              >
                <DiceGlyph value={dice} className="size-8" />
                <span className="text-[11px] text-muted">Roll {dice}</span>
                <span className="text-[13px] font-semibold tracking-tight text-ink">
                  {inRange && minor !== null ? formatBDT(dice * minor) : '—'}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-start gap-2.5 rounded-2xl bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-muted">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            Changing the multiplier only affects <span className="font-semibold text-ink-soft">future rolls</span>. Rolls
            you already made keep the target they were created with, so past days never change retroactively.
          </p>
        </div>
      </form>
    </SettingsSection>
  );
}
