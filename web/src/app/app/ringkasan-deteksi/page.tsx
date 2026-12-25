import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { EarlyDetectionSummaryScreen } from '@/presentation/health-logs/early-detection-summary';

export const metadata: Metadata = {
  title: 'Ringkasan Deteksi Dini & Cetak untuk Dokter — BantuSehat',
  description: 'Semua hasil tes awal dan pengukuran mandiri Anda dalam satu halaman, siap dicetak sebagai PDF.',
};

export default function RingkasanDeteksiPage() {
  return (
    <AppShell currentPath="/app/ringkasan-deteksi">
      <EarlyDetectionSummaryScreen />
    </AppShell>
  );
}
