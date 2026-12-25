import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthFallback } from '@/components/auth/AuthFallback';
import { AuthShell } from '@/components/auth/AuthShell';
import { LoginForm } from '@/components/auth/LoginForm';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to RollSave to roll today’s dice and keep your savings streak going.',
};

export default function LoginPage() {
  return (
    <AuthShell>
      <Suspense fallback={<AuthFallback />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
