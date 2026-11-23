import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { ScreeningScreen } from '@/presentation/screening/screening-screen';

export const metadata: Metadata = {
  title: 'Pusat Deteksi Dini — HEALTY (MediCore AI)',
  description:
    'Pusat Deteksi Dini Penyakit dengan Kartu Skrining dan Wawancara Terpandu Ala Dokter berbasis panduan Kemenkes RI.',
};

export default async function SkriningPage({
  searchParams,
}: {
  searchParams: Promise<{ module?: string }>;
}) {
  const { module: initialModuleId } = await searchParams;

  return (
    <AppShell currentPath="/app/skrining" title="Pusat Deteksi Dini">
      <ScreeningScreen initialModuleId={initialModuleId} />
    </AppShell>
  );
}
