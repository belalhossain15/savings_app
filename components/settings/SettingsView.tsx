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
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { cn } from '@/lib/utils';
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
    setActive(id);
    const element = document.getElementById(id);
    if (!element) return;
    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      <PageHeader
        title="Settings"
        subtitle="Tune your multiplier, appearance, reminders, timezone and backups, and sync your phone with your laptop over Wi-Fi. Everything is saved on this device as you go."
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-7">
        {/* Section index */}
        <nav aria-label="Settings sections" className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <ul className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:gap-1.5 lg:overflow-visible lg:px-0">
            {SECTIONS.map((section) => {
              const isActive = active === section.id;
              return (
                <li key={section.id} className="shrink-0 lg:shrink">
                  <button
                    type="button"
                    onClick={() => jumpTo(section.id)}
                    aria-current={isActive ? 'true' : undefined}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-full px-4 py-2.5 text-[13px] font-bold transition-colors',
                      isActive ? 'bg-primary text-on-primary' : 'text-muted hover:bg-surface hover:text-ink',
                    )}
                  >
                    <section.icon className="size-4 shrink-0" aria-hidden />
                    {section.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Cards */}
        <div className="flex min-w-0 flex-col gap-5 lg:gap-6">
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
