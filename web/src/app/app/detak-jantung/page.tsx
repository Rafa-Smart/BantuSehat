import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { HeartRateLockedView } from '@/presentation/heart-rate/heart-rate-locked-view';

export const metadata: Metadata = {
  title: 'Deteksi Detak Jantung (PPG) — BantuSehat',
  description:
    'Pengukuran detak jantung Contact PPG kamera + flash tersedia di aplikasi Android BantuSehat.',
};

export default function DetakJantungPage() {
  return (
    <AppShell currentPath="/app/detak-jantung" title="Detak Jantung">
      <HeartRateLockedView />
    </AppShell>
  );
}
