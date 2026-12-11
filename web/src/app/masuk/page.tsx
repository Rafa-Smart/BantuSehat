import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';
import { LoginFormFromQuery } from '@/presentation/auth/login-form-from-query';

export const metadata: Metadata = {
  title: 'Masuk | BantuSehat MediCore AI',
  description:
    'Masuk ke akun BantuSehat Anda untuk mengakses konsultasi triase klinis, hasil laboratorium, dan rekam medis SOAP elektronik.',
};

export default function MasukPage() {
  return (
    <GlassBackdrop className="flex min-h-dvh flex-col justify-center items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-md my-auto">
        <FrostedGlassCard enableDoubleBezel padding="p-6 sm:p-8" className="shadow-2xl">
          <Suspense
            fallback={
              <LoadingSkeleton variant="page" count={1} label="Memuat formulir masuk" />
            }
          >
            <LoginFormFromQuery />
          </Suspense>
        </FrostedGlassCard>
      </div>
    </GlassBackdrop>
  );
}
