import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';
import { RecoverPasswordForm } from '@/presentation/auth/recover-password-form';

export const metadata: Metadata = {
  title: 'Pemulihan Kata Sandi | BantuSehat MediCore AI',
  description:
    'Minta tautan pemulihan kata sandi akun BantuSehat Anda untuk mengatur ulang akses rekam medis dan konsultasi klinis.',
};

export default function LupaSandiPage() {
  return (
    <GlassBackdrop className="flex min-h-dvh flex-col justify-center items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-md my-auto">
        <FrostedGlassCard enableDoubleBezel padding="p-6 sm:p-8" className="shadow-2xl">
          <Suspense
            fallback={
              <LoadingSkeleton variant="page" count={1} label="Memuat formulir" />
            }
          >
            <RecoverPasswordForm />
          </Suspense>
        </FrostedGlassCard>
      </div>
    </GlassBackdrop>
  );
}
