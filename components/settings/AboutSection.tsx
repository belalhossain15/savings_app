'use client';

import { Info, ShieldCheck } from 'lucide-react';
import { InstallAppRow } from '@/components/pwa/InstallControls';
import { Badge } from '@/components/ui/Badge';
import { APP_DESCRIPTION, APP_NAME, APP_VERSION } from '@/lib/config';
import { useAuthStore } from '@/stores/useAuthStore';
import { SettingsSection } from './SettingsSection';

/** App info, install prompt and an honest note about preview mode. */
export function AboutSection() {
  const demoMode = useAuthStore((state) => state.demoMode);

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

      {demoMode ? (
        <div className="flex items-start gap-3 rounded-2xl bg-surface-2 px-4 py-3.5 text-[13px] leading-relaxed text-ink-soft">
          <ShieldCheck className="mt-0.5 size-[18px] shrink-0 text-warning-strong" aria-hidden />
          <p>
            <span className="font-semibold text-ink">Demo preview mode is on.</span> Everything you see is stored only in
            this browser and starts from generated sample history. There is no account server yet, so nothing here
            leaves your device.
          </p>
        </div>
      ) : null}

      <p className="text-[13px] leading-relaxed text-muted">
        {APP_NAME} is open source. Money is stored as integer paisa and every date is a calendar key in your own
        timezone.
      </p>
    </SettingsSection>
  );
}
