import type { Metadata } from 'next';
import { DashboardView } from '@/components/dashboard/DashboardView';

export const metadata: Metadata = {
  title: 'Dashboard',
  description: 'Roll today’s dice and track your daily savings streak.',
};

export default function DashboardPage() {
  return <DashboardView />;
}
