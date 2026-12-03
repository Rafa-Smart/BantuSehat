import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { EarlyDetectionSummaryScreen } from '@/presentation/health-logs/early-detection-summary';

export const metadata: Metadata = {
  title: 'Ringkasan Deteksi Dini & Cetak Dokter — BantuSehat',
  description: 'Linimasa terpadu hasil skrining dan pengukuran mandiri siap cetak PDF.',
};

export default function RingkasanDeteksiPage() {
  return (
    <AppShell currentPath="/app/ringkasan-deteksi" title="Ringkasan Deteksi Dini">
      <EarlyDetectionSummaryScreen />
    </AppShell>
  );
}
