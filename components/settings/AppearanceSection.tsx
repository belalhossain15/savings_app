'use client';

import { useTransition } from 'react';
import { Monitor, Moon, Palette, Play, Sun } from '@/components/ui/icons';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Switch } from '@/components/ui/Switch';
import { useBusyAction } from '@/hooks/useBusyAction';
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
  const [soundSaving, beginSoundSave, endSoundSave] = useBusyAction();

  async function handleSoundToggle(next: boolean): Promise<void> {
    if (!beginSoundSave()) return;
    setSoundEnabled(next); // instant feedback
    try {
      await updateSettings({ soundEnabled: next });
    } catch (error) {
      setSoundEnabled(!next); // roll back
      toast(getErrorMessage(error, 'Could not save the sound preference.'), 'error');
    } finally {
      endSoundSave();
    }
  }

  return (
    <SettingsSection
      id="appearance"
      icon={Palette}
      title="Appearance"
      description="Theme and sound for this device."
      tone="accent"
    >
      <SettingRow
        title="Theme"
        description="Light, dark, or match your device."
      >
        <SegmentedControl<ThemePreference>
          ariaLabel="Theme"
          value={theme}
          onChange={(next) => {
            if (themePending || next === theme) return;
            startThemeTransition(async () => {
              await changeTheme(next);
            });
          }}
          size="sm"
          disabled={themePending}
          className={themePending ? 'opacity-80' : undefined}
          options={[
            { value: 'light', label: 'Light', icon: <Icon icon={Sun} size="xs" /> },
            { value: 'dark', label: 'Dark', icon: <Icon icon={Moon} size="xs" /> },
            { value: 'system', label: 'System', icon: <Icon icon={Monitor} size="xs" /> },
          ]}
        />
      </SettingRow>

      <SettingRow
        title="Sound effects"
        description="Dice roll, landing thud and confirm chime. Off by default."
      >
        <div className="flex flex-wrap items-center gap-s-2xs">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => playConfirmSound()}
            aria-label="Play confirmation sound sample"
          >
            <Icon icon={Play} size="sm" />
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

      <p className="text-label leading-relaxed text-muted">
        Animations slow down when your device has{' '}
        <span className="font-semibold text-ink-soft">Reduce motion</span> enabled.
      </p>
    </SettingsSection>
  );
}
