import type { ReactNode } from 'react';
import { AppShell } from '@/components/navigation/AppShell';

/** All signed-in screens share the responsive sidebar / bottom-nav frame. */
export default function AppGroupLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
