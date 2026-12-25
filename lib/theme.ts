import type { ThemePreference } from '@/types/domain';

export type ResolvedTheme = 'light' | 'dark';

export const THEME_COLORS = {
  light: '#F5F2EA',
  dark: '#0F120D',
} as const;

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light';
  return preference;
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

/** Apply the resolved theme to <html> so CSS variables switch instantly. */
export function applyThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', resolved);
  root.style.colorScheme = resolved;
}

/**
 * Inline script injected into <head> before first paint to avoid a theme flash.
 * Mirrors useUIStore's persistence keys (keep in sync with STORAGE_KEYS.theme).
 */
export const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('rollsave.theme')||'system';var d=p==='dark'||(p!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.setAttribute('data-theme',d?'dark':'light');r.style.colorScheme=d?'dark':'light';}catch(e){try{document.documentElement.setAttribute('data-theme','light');}catch(_e){}}})();`;
