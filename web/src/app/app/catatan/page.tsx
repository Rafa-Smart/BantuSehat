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
    <AppShell currentPath="/app/catatan" title="Catatan Medis S-O-A-P">
      <Suspense fallback={<div className="p-6 text-sm text-text-muted">Memuat catatan medis…</div>}>
        <SoapScreen />
      </Suspense>
    </AppShell>
  );
}
