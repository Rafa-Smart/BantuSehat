import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AppShell } from '@/presentation/shell/app-shell';
import { SoapScreen } from '@/presentation/soap/soap-screen';

export const metadata: Metadata = {
  title: 'Catatan Medis S-O-A-P & RME — BantuSehat (MediCore AI)',
  description:
    'Rekam Medis Elektronik (RME) terstandarisasi format SOAP sesuai regulasi Permenkes No. 24/2022 dan UU PDP No. 27/2022.',
};

export default function CatatanPage() {
  return (
    <AppShell currentPath="/app/catatan">
      <Suspense fallback={<LoadingSkeleton variant="page" label="Memuat catatan medis" />}>
        <SoapScreen />
      </Suspense>
    </AppShell>
  );
}
