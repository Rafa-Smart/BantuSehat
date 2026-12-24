import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { VisualAcuityScreen } from '@/presentation/visual-acuity/visual-acuity-screen';

export const metadata: Metadata = {
  title: 'Tes Ketajaman Penglihatan (Tumbling E) — BantuSehat',
  description: 'Tes ketajaman mata dengan huruf E, didahului pengaturan layar. Hasilnya perkiraan awal.',
};

export default function TesPenglihatanPage() {
  return (
    <AppShell currentPath="/app/tes-penglihatan">
      <VisualAcuityScreen />
    </AppShell>
  );
}
