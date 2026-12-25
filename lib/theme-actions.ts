import { useSavingsStore } from '@/stores/useSavingsStore';
import { useUIStore } from '@/stores/useUIStore';
import type { ThemePreference } from '@/types/domain';

/**
 * Change the theme everywhere: instantly in the UI (and localStorage) and in
 * the saved local settings so the preference survives backups and resets.
 */
export async function changeTheme(preference: ThemePreference): Promise<void> {
  useUIStore.getState().setTheme(preference);
  const savings = useSavingsStore.getState();
  if (savings.status !== 'ready' || !savings.settings) return;
  if (savings.settings.theme === preference) return;
  try {
    await savings.updateSettings({ theme: preference });
  } catch {
    // The local preference still applies immediately; it will retry on the next change.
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
