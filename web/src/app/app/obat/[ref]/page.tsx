import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { MedicineDetailScreen } from '@/presentation/medicine-detail/medicine-detail-screen';

export const metadata: Metadata = {
  title: 'Detail Obat BPOM — BantuSehat',
  description: 'Informasi registrasi obat dari Cek BPOM: nomor izin edar, golongan, dan masa berlaku.',
};

export default async function MedicineDetailPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return (
    <AppShell currentPath="/app/radar">
      <div className="mx-auto max-w-2xl p-4">
        <MedicineDetailScreen key={ref} productRef={ref} />
      </div>
    </AppShell>
  );
}
