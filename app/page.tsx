import type { Metadata } from 'next';
import { AppLaunch } from '@/components/app/AppLaunch';

export const metadata: Metadata = {
  title: 'RollSave',
};

export default function HomePage() {
  return <AppLaunch />;
}
