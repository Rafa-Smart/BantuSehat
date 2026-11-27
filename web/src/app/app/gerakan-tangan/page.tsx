import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { HandTremorHistory } from '@/presentation/hand-tremor/hand-tremor-history';

export const metadata: Metadata = {
  title: 'Riwayat Gerakan Tangan — BantuSehat',
  description: 'Lihat riwayat ringkasan sensor gerakan dari aplikasi Android.',
};

export default function GerakanTanganPage() {
  return (
    <AppShell currentPath="/app/gerakan-tangan" title="Gerakan Tangan">
      <HandTremorHistory />
    </AppShell>
  );
}
