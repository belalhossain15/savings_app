import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthFallback } from '@/components/auth/AuthFallback';
import { AuthShell } from '@/components/auth/AuthShell';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';

export const metadata: Metadata = {
  title: 'Reset password',
  description: 'Choose a new password for your RollSave account.',
};

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <Suspense fallback={<AuthFallback />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
