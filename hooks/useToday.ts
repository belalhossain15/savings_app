'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_TIMEZONE } from '@/lib/config';
import { todayInTimeZone } from '@/lib/savings/dates';

/**
 * "Today" as a YYYY-MM-DD key in the user's timezone. Re-checks periodically
 * and when the tab becomes visible again, so the app crosses midnight cleanly.
 */
export function useToday(timezone: string | null | undefined): string {
  const zone = timezone || DEFAULT_TIMEZONE;
  const [today, setToday] = useState<string>(() => todayInTimeZone(zone));

  useEffect(() => {
    const update = (): void => {
      const next = todayInTimeZone(zone);
      setToday((current) => (current === next ? current : next));
    };
    update();
    const interval = window.setInterval(update, 30_000);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('focus', update);
    };
  }, [zone]);

  return today;
}

/** Current minutes since midnight in a timezone (used for greetings). */
export function minutesInTimeZone(timeZone: string, now: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    return hour * 60 + minute;
  } catch {
    return now.getHours() * 60 + now.getMinutes();
  }
}

export function greetingForMinutes(minutes: number): string {
  if (minutes < 5 * 60) return 'Still up';
  if (minutes < 12 * 60) return 'Good morning';
  if (minutes < 17 * 60) return 'Good afternoon';
  if (minutes < 21 * 60) return 'Good evening';
  return 'Winding down';
}
