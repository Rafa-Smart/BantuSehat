import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { RadarScreen } from '@/presentation/radar/radar-screen';

export const metadata: Metadata = {
  title: 'Radar Faskes & Apotek BPOM — BantuSehat (MediCore AI)',
  description:
    'Deteksi fasilitas kesehatan siaga 24 jam, IGD, dan katalog obat resmi terdaftar BPOM terdekat.',
};

export default function RadarPage() {
  return (
    <AppShell currentPath="/app/radar" title="Radar Faskes & Apotek">
      <RadarScreen />
    </AppShell>
  );
}
