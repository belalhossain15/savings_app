import { CalendarDays, ChartColumn, History, House, Settings, Target, type LucideIcon } from '@/components/ui/icons';

export interface NavItem {
  href: string;
  label: string;
  /** Shorter label for the six-item mobile tab bar. */
  mobileLabel?: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: House },
  { href: '/challenge', label: '365 Challenge', mobileLabel: 'Challenge', icon: Target },
  { href: '/history', label: 'History', icon: History },
  { href: '/statistics', label: 'Statistics', icon: ChartColumn },
  { href: '/calendar', label: 'Calendar', icon: CalendarDays },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function isNavActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function pageTitleFor(pathname: string | null): string {
  const match = NAV_ITEMS.find((item) => isNavActive(pathname, item.href));
  return match?.label ?? 'RollSave';
}
