import type { Metadata } from 'next';
import { SettingsView } from '@/components/settings/SettingsView';

export const metadata: Metadata = {
  title: 'Settings',
  description: 'Multiplier, appearance, reminders, timezone, export/import and account settings.',
};

export default function SettingsPage() {
  return <SettingsView />;
}
