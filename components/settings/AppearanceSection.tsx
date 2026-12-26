'use client';

import { useState, useTransition } from 'react';
import { Monitor, Moon, Palette, Play, Sun } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Switch } from '@/components/ui/Switch';
import { playConfirmSound } from '@/lib/sound/synth';
import { changeTheme } from '@/lib/theme-actions';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { ThemePreference } from '@/types/domain';
import { getErrorMessage } from '@/lib/utils';
import { SettingRow, SettingsSection } from './SettingsSection';

/** Theme preference and optional sound effects. */
export function AppearanceSection() {
  const theme = useUIStore((state) => state.theme);
  const soundEnabled = useUIStore((state) => state.soundEnabled);
  const setSoundEnabled = useUIStore((state) => state.setSoundEnabled);
  const updateSettings = useSavingsStore((state) => state.updateSettings);
  const toast = useUIStore((state) => state.toast);

  const [themePending, startThemeTransition] = useTransition();
  const [soundSaving, setSoundSaving] = useState(false);

  async function handleSoundToggle(next: boolean): Promise<void> {
    if (soundSaving) return;
    setSoundSaving(true);
    setSoundEnabled(next); // instant feedback
    try {
      await updateSettings({ soundEnabled: next });
    } catch (error) {
      setSoundEnabled(!next); // roll back
      toast(getErrorMessage(error, 'Could not save the sound preference.'), 'error');
    } finally {
      setSoundSaving(false);
    }
  }

  return (
    <SettingsSection
      id="appearance"
      icon={Palette}
      title="Appearance"
      description="Pick how RollSave looks on this device. Your choice is saved on this device only."
      tone="accent"
    >
      <SettingRow
        title="Theme"
        description="Light, dark, or follow your device setting. Changes apply instantly."
      >
        <SegmentedControl<ThemePreference>
          ariaLabel="Theme"
          value={theme}
          onChange={(next) => {
            startThemeTransition(() => {
              void changeTheme(next);
            });
          }}
          size="sm"
          className={themePending ? 'opacity-80' : undefined}
          options={[
            { value: 'light', label: 'Light', icon: <Sun className="size-3.5" aria-hidden /> },
            { value: 'dark', label: 'Dark', icon: <Moon className="size-3.5" aria-hidden /> },
            { value: 'system', label: 'System', icon: <Monitor className="size-3.5" aria-hidden /> },
          ]}
        />
      </SettingRow>

      <SettingRow
        title="Sound effects"
        description="Dice rattle, landing thud and a happy chime on confirm. Off by default — only plays when you turn it on."
      >
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => playConfirmSound()} aria-label="Play confirmation sound sample">
            <Play className="size-3.5" aria-hidden />
            Play sample
          </Button>
          <Switch
            checked={soundEnabled}
            onCheckedChange={(next) => void handleSoundToggle(next)}
            disabled={soundSaving}
            aria-label="Sound effects"
          />
        </div>
      </SettingRow>

      <p className="text-[13px] leading-relaxed text-muted">
        Animations (dice tumble, confetti, counting numbers) automatically calm down when your device has{' '}
        <span className="font-semibold text-ink-soft">Reduce motion</span> enabled.
      </p>
    </SettingsSection>
  );
}
