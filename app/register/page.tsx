import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthFallback } from '@/components/auth/AuthFallback';
import { AuthShell } from '@/components/auth/AuthShell';
import { RegisterForm } from '@/components/auth/RegisterForm';

export const metadata: Metadata = {
  title: 'Create account',
  description: 'Create a free RollSave account and start rolling the dice once a day.',
};

export default function RegisterPage() {
  return (
    <AuthShell>
      <Suspense fallback={<AuthFallback />}>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
