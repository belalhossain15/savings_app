import type { Metadata } from 'next';
import { StatisticsView } from '@/components/statistics/StatisticsView';

export const metadata: Metadata = {
  title: 'Statistics',
  description: 'KPIs, monthly trends, daily savings, weekly comparisons and a consistency heatmap.',
};

export default function StatisticsPage() {
  return <StatisticsView />;
}
