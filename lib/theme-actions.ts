import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { ThemePreference } from '@/types/domain';
import { getErrorMessage } from '@/lib/utils';

/**
 * Change the theme everywhere: instantly in the UI (and localStorage) and in
 * the saved local settings so the preference survives backups and resets.
 * If the saved copy cannot be written, the local theme is rolled back and the
 * failure is reported instead of being silently swallowed.
 */
export async function changeTheme(preference: ThemePreference): Promise<boolean> {
  const ui = useUIStore.getState();
  const previous = ui.theme;
  ui.setTheme(preference);

  const savings = useSavingsStore.getState();
  if (savings.status !== 'ready' || !savings.settings) return true;
  if (savings.settings.theme === preference) return true;

  try {
    await savings.updateSettings({ theme: preference });
    return true;
  } catch (error) {
    const current = useUIStore.getState();
    current.setTheme(previous);
    current.toast(
      getErrorMessage(error, 'Could not save the theme preference. Please try again.'),
      'error',
    );
    return false;
  }
}

export function nextThemePreference(
  preference: ThemePreference,
  resolved: 'light' | 'dark',
): ThemePreference {
  if (preference === 'light') return 'dark';
  if (preference === 'dark') return 'system';
  return resolved === 'dark' ? 'light' : 'dark';
}
