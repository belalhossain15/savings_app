'use client';

import { HardDrive, Info } from '@/components/ui/icons';
import { InstallAppRow } from '@/components/pwa/InstallControls';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { APP_DESCRIPTION, APP_NAME, APP_VERSION } from '@/lib/config';
import { SettingNote, SettingsSection } from './SettingsSection';

/** App info, install prompt and an honest note about where data lives. */
export function AboutSection() {
  return (
    <SettingsSection
      id="about"
      icon={Info}
      title="About RollSave"
      description={APP_DESCRIPTION}
      tone="neutral"
      badge={<Badge tone="outline">v{APP_VERSION}</Badge>}
    >
      <InstallAppRow />

      <SettingNote className="flex items-start gap-s-xs text-ink-soft">
        <Icon icon={HardDrive} size="md" className="mt-0.5 text-ink-soft" />
        <p>
          <span className="font-bold text-ink">Saved on this device.</span> Works fully offline with no account or
          cloud. Optionally sync your own phone and laptop over home Wi-Fi, or move data with JSON backups.
        </p>
      </SettingNote>

      <p className="text-label leading-relaxed text-muted">
        {APP_NAME} is open source. Amounts are stored as integer paisa; dates use your own timezone.
      </p>
    </SettingsSection>
  );
}
