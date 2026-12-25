import type { Metadata } from 'next';
import { CalendarView } from '@/components/calendar/CalendarView';

export const metadata: Metadata = {
  title: 'Calendar',
  description: 'A month-by-month view of saved days, pending rolls and missed days.',
};

export default function CalendarPage() {
  return <CalendarView />;
}
