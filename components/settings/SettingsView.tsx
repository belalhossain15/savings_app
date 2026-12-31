'use client';

import { useEffect, useState } from 'react';
import {
  Bell,
  Coins,
  Database,
  Globe,
  Info,
  Link2,
  Palette,
  UserRound,
  type LucideIcon,
} from '@/components/ui/icons';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { haptic } from '@/lib/haptics';
import { cn, preferredScrollBehavior } from '@/lib/utils';
import { AboutSection } from './AboutSection';
import { AppearanceSection } from './AppearanceSection';
import { DataSection } from './DataSection';
import { NotificationsSection } from './NotificationsSection';
import { ProfileSection } from './ProfileSection';
import { RegionSection } from './RegionSection';
import { SavingsSection } from './SavingsSection';
import { SyncSection } from './SyncSection';

const SECTIONS: Array<{ id: string; label: string; icon: LucideIcon }> = [
  { id: 'savings', label: 'Savings', icon: Coins },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'timezone', label: 'Timezone', icon: Globe },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'sync', label: 'Sync', icon: Link2 },
  { id: 'data', label: 'Your data', icon: Database },
  { id: 'about', label: 'About', icon: Info },
];

/** Settings page: section index (scroll-spy) plus all settings cards. */
export function SettingsView() {
  const [active, setActive] = useState<string>('savings');

  // Highlight the section currently in view.
  useEffect(() => {
    const elements = SECTIONS.map((section) => document.getElementById(section.id)).filter(
      (element): element is HTMLElement => element !== null,
    );
    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) setActive(visible[0].target.id);
      },
      { rootMargin: '-96px 0px -55% 0px', threshold: 0 },
    );
    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function jumpTo(id: string): void {
    haptic('tap');
    setActive(id);
    const element = document.getElementById(id);
    if (!element) return;
    element.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'start' });
  }

  return (
    <div className="flex flex-col gap-s-md lg:gap-s-lg">
      <PageHeader
        title="Settings"
        subtitle="Set your multiplier, appearance, reminders, timezone and backups. Sync phone and laptop over Wi-Fi."
      />

      <div className="grid grid-cols-1 gap-s-md lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-s-lg">
        {/* Section index */}
        <nav aria-label="Settings sections" className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <ul className="no-scrollbar -mx-s-3xs flex gap-s-2xs overflow-x-auto px-s-3xs pb-s-3xs lg:mx-0 lg:flex-col lg:gap-s-2xs lg:overflow-visible lg:px-0">
            {SECTIONS.map((section) => {
              const isActive = active === section.id;
              return (
                <li key={section.id} className="shrink-0 lg:shrink">
                  <button
                    type="button"
                    onClick={() => jumpTo(section.id)}
                    aria-current={isActive ? 'true' : undefined}
                    className={cn(
                      'flex min-h-11 w-full items-center gap-s-xs rounded-full px-s-sm py-s-xs text-label font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.98]',
                      isActive ? 'bg-primary text-on-primary' : 'text-muted hover:bg-surface hover:text-ink',
                    )}
                  >
                    <Icon icon={section.icon} size="sm" active={isActive} />
                    {section.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Cards */}
        <div className="flex min-w-0 flex-col gap-s-md lg:gap-s-lg">
          <SavingsSection />
          <AppearanceSection />
          <RegionSection />
          <NotificationsSection />
          <ProfileSection />
          <SyncSection />
          <DataSection />
          <AboutSection />
        </div>
      </div>
    </div>
  );
}
