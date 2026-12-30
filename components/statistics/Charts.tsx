'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/Skeleton';

function ChartSkeleton() {
  return <Skeleton className="h-[280px] w-full rounded-tile" />;
}

/**
 * Recharts is heavy and measures the DOM, so the chart modules are loaded
 * client-side only. Each one shows a skeleton while its chunk loads.
 */
export const MonthlyBarChart = dynamic(
  () => import('./charts/MonthlyBarChart').then((mod) => mod.MonthlyBarChart),
  { ssr: false, loading: () => <ChartSkeleton /> },
);

export const DailyAreaChart = dynamic(
  () => import('./charts/DailyAreaChart').then((mod) => mod.DailyAreaChart),
  { ssr: false, loading: () => <ChartSkeleton /> },
);

export const WeeklyBarChart = dynamic(
  () => import('./charts/WeeklyBarChart').then((mod) => mod.WeeklyBarChart),
  { ssr: false, loading: () => <ChartSkeleton /> },
);
