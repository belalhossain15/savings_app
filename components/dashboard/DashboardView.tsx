'use client';

import { useMemo } from 'react';
import { useToday } from '@/hooks/useToday';
import {
  computeStats,
  dailySeries,
  getTodayView,
  profileStartDate,
} from '@/lib/savings/engine';
import { useSavingsStore } from '@/stores/useSavingsStore';
import { ChallengeCard } from './ChallengeCard';
import { DiceHero } from './DiceHero';
import { GreetingHeader } from './GreetingHeader';
import { Last7DaysCard } from './Last7DaysCard';
import { MonthlyProgressCard } from './MonthlyProgressCard';
import { TotalsCard } from './TotalsCard';

/** Home dashboard: greeting, the 3D dice hero, totals, the week and the month. */
export function DashboardView() {
  const profile = useSavingsStore((state) => state.profile)!;
  const settings = useSavingsStore((state) => state.settings)!;
  const rolls = useSavingsStore((state) => state.rolls);
  const transactions = useSavingsStore((state) => state.transactions);

  const today = useToday(profile.timezone);
  const startDate = profileStartDate(profile);

  const view = useMemo(
    () => getTodayView(rolls, transactions, today, startDate),
    [rolls, transactions, today, startDate],
  );
  const stats = useMemo(
    () => computeStats(rolls, transactions, today, startDate),
    [rolls, transactions, today, startDate],
  );
  const last7 = useMemo(
    () => dailySeries(rolls, transactions, today, 7, startDate),
    [rolls, transactions, today, startDate],
  );

  return (
    <div className="flex flex-col gap-4 sm:gap-5 lg:gap-6">
      <GreetingHeader
        name={profile.displayName}
        today={today}
        timeZone={profile.timezone}
        currentStreak={stats.currentStreak}
      />

      {/* key: a new calendar day (or returning from another tab) starts fresh */}
      <DiceHero key={today} view={view} multiplierMinor={settings.savingsMultiplierMinor} />

      <ChallengeCard />

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="order-1 lg:col-span-7">
          <TotalsCard stats={stats} startDate={startDate} />
        </div>
        <div className="order-2 lg:order-3 lg:col-span-12">
          <Last7DaysCard points={last7} rolls={rolls} today={today} />
        </div>
        <div className="order-3 lg:order-2 lg:col-span-5">
          <MonthlyProgressCard stats={stats} today={today} />
        </div>
      </div>
    </div>
  );
}
