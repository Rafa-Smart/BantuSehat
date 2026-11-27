import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { VisualAcuityScreen } from '@/presentation/visual-acuity/visual-acuity-screen';

export const metadata: Metadata = {
  title: 'Tes Ketajaman Penglihatan (Tumbling E) — BantuSehat',
  description: 'Tes arah optotype Tumbling E dengan kalibrasi layar dan hasil indikatif.',
};

export default function TesPenglihatanPage() {
  return (
    <AppShell currentPath="/app/tes-penglihatan" title="Tes Penglihatan">
      <VisualAcuityScreen />
    </AppShell>
  );
}
