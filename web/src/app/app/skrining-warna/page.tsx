import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { ColorVisionScreen } from '@/presentation/color-vision/color-vision-screen';

export const metadata: Metadata = {
  title: 'Skrining Persepsi Warna — BantuSehat',
  description: 'Skrining indikatif persepsi warna dengan plat titik buatan BantuSehat (bukan Ishihara).',
};

export default function SkriningWarnaPage() {
  return (
    <AppShell currentPath="/app/skrining-warna" title="Skrining Warna">
      <ColorVisionScreen />
    </AppShell>
  );
}
