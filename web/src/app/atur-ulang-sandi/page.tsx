import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';
import { ResetPasswordForm } from '@/presentation/auth/reset-password-form';

export const metadata: Metadata = {
  title: 'Atur Ulang Kata Sandi | BantuSehat MediCore AI',
  description: 'Atur ulang kata sandi akun BantuSehat Anda dengan kata sandi baru yang aman.',
};

export default function AturUlangSandiPage() {
  return (
    <GlassBackdrop className="flex min-h-dvh flex-col justify-center items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-md my-auto">
        <FrostedGlassCard enableDoubleBezel padding="p-6 sm:p-8" className="shadow-2xl">
          <Suspense
            fallback={
              <div className="text-center text-xs py-8 text-text-muted">
                Memuat formulir...
              </div>
            }
          >
            <ResetPasswordForm />
          </Suspense>
        </FrostedGlassCard>
      </div>
    </GlassBackdrop>
  );
}
