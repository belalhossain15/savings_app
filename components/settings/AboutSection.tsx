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

      <div className="flex items-start gap-3 rounded-2xl bg-surface-2 px-4 py-3.5 text-[13px] leading-relaxed text-ink-soft">
        <HardDrive className="mt-0.5 size-[18px] shrink-0 text-ink-soft" aria-hidden />
        <p>
          <span className="font-bold text-ink">Saved on this device.</span> RollSave works fully offline with no
          account, no cloud and nothing sent to the internet. You can optionally sync your own phone and laptop
          directly over your home Wi-Fi in “Sync laptop &amp; phone”, or move data with JSON backups in “Your data”.
        </p>
      </div>

      <p className="text-[13px] leading-relaxed text-muted">
        {APP_NAME} is open source. Money is stored as integer paisa and every date is a calendar key in your own
        timezone.
      </p>
    </SettingsSection>
  );
}
