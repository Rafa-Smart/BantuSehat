import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';
import { LoginForm } from '@/presentation/auth/login-form';

export const metadata: Metadata = {
  title: 'Daftar Akun Baru | BantuSehat MediCore AI',
  description:
    'Buat akun BantuSehat baru untuk layanan konsultasi klinis, skrining mandiri, dan integrasi rekam medis digital berstandar Kemenkes RI.',
};

export default function DaftarPage() {
  return (
    <GlassBackdrop className="flex min-h-dvh flex-col justify-center items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-md my-auto">
        <FrostedGlassCard enableDoubleBezel padding="p-6 sm:p-8" className="shadow-2xl">
          <Suspense
            fallback={
              <LoadingSkeleton variant="page" count={1} label="Memuat formulir pendaftaran" />
            }
          >
            <LoginForm initialMode="register" />
          </Suspense>
        </FrostedGlassCard>
      </div>
    </GlassBackdrop>
  );
}
