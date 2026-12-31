'use client';

import { useTransition } from 'react';
import { Monitor, Moon, Sun } from '@/components/ui/icons';
import { IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { changeTheme, nextThemePreference } from '@/lib/theme-actions';
import { useUIStore } from '@/stores/useUIStore';

const LABELS = {
  light: 'Light theme',
  dark: 'Dark theme',
  system: 'System theme',
} as const;

/** Cycles light → dark → system. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useUIStore((state) => state.theme);
  const resolvedTheme = useUIStore((state) => state.resolvedTheme);
  const [pending, startTransition] = useTransition();
  const next = nextThemePreference(theme, resolvedTheme);
  const themeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;

  return (
    <IconButton
      label={
        pending
          ? 'Saving theme preference…'
          : `${LABELS[theme]} — switch to ${LABELS[next].toLowerCase()}`
      }
      variant="secondary"
      size="icon-sm"
      className={className}
      loading={pending}
      disabled={pending}
      onClick={() => {
        if (pending) return;
        startTransition(async () => {
          await changeTheme(next);
        });
      }}
    >
      <Icon icon={themeIcon} size="md" />
    </IconButton>
  );
}
