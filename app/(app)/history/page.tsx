import type { Metadata } from 'next';
import { HistoryView } from '@/components/history/HistoryView';

export const metadata: Metadata = {
  title: 'History',
  description: 'Every roll and every confirmed saving, with search, filters and an audit trail.',
};

export default function HistoryPage() {
  return <HistoryView />;
}
