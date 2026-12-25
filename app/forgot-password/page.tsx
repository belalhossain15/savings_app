import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthFallback } from '@/components/auth/AuthFallback';
import { AuthShell } from '@/components/auth/AuthShell';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'Forgot password',
  description: 'Request a secure link to reset your RollSave password.',
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <Suspense fallback={<AuthFallback />}>
        <ForgotPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
