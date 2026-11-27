import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { AstigmatismScreen } from '@/presentation/astigmatism/astigmatism-screen';

export const metadata: Metadata = {
  title: 'Tes Astigmatisme (Astigmatic Dial) — BantuSehat',
  description: 'Skrining indikatif perbedaan ketajaman garis radial per mata, bukan diagnosis refraksi.',
};

export default function TesAstigmatismePage() {
  return (
    <AppShell currentPath="/app/tes-astigmatisme" title="Tes Astigmatisme">
      <AstigmatismScreen />
    </AppShell>
  );
}
