import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthFallback } from '@/components/auth/AuthFallback';
import { AuthShell } from '@/components/auth/AuthShell';
import { CallbackView } from '@/components/auth/CallbackView';

export const metadata: Metadata = {
  title: 'Email link',
  description: 'RollSave email link handler.',
};

export default function AuthCallbackPage() {
  return (
    <AuthShell>
      <Suspense fallback={<AuthFallback />}>
        <CallbackView />
      </Suspense>
    </AuthShell>
  );
}
