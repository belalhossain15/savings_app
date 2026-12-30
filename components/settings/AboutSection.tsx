'use client';

import { HardDrive, Info } from 'lucide-react';
import { InstallAppRow } from '@/components/pwa/InstallControls';
import { Badge } from '@/components/ui/Badge';
import { APP_DESCRIPTION, APP_NAME, APP_VERSION } from '@/lib/config';
import { SettingsSection } from './SettingsSection';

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

      <div className="flex items-start gap-s-xs rounded-2xl bg-surface-2 px-s-sm py-s-sm text-[13px] leading-relaxed text-ink-soft">
        <HardDrive className="mt-0.5 size-[18px] shrink-0 text-ink-soft" aria-hidden />
        <p>
          <span className="font-bold text-ink">Saved on this device.</span> Works fully offline with no account or
          cloud. Optionally sync your own phone and laptop over home Wi-Fi, or move data with JSON backups.
        </p>
      </div>

      <p className="text-[13px] leading-relaxed text-muted">
        {APP_NAME} is open source. Amounts are stored as integer paisa; dates use your own timezone.
      </p>
    </SettingsSection>
  );
}
