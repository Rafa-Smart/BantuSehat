import type { Metadata } from 'next';
import { Suspense } from 'react';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';
import { ConsentScreen } from '@/presentation/consent/consent-screen';

export const metadata: Metadata = {
  title: 'Pemberitahuan & Persetujuan Privasi | BantuSehat MediCore AI',
  description:
    'Persetujuan eksplisit pemrosesan data medis pasien dan integrasi CDSS AI sesuai UU PDP No. 27/2022.',
};

export default function ConsentPage() {
  return (
    <GlassBackdrop className="flex min-h-dvh flex-col justify-center items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-2xl my-auto">
        <Suspense
          fallback={
            <div className="text-center text-xs py-8 text-text-muted">
              Memuat lembar persetujuan privasi...
            </div>
          }
        >
          <ConsentScreen />
        </Suspense>
      </div>
    </GlassBackdrop>
  );
}
