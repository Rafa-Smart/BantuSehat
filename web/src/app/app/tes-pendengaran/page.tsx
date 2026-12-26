import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { HearingScreeningScreen } from '@/presentation/hearing/hearing-screening-screen';

export const metadata: Metadata = {
  title: 'Skrining Pendengaran — BantuSehat',
  description: 'Tes nada pendengaran perkiraan awal untuk telinga kanan dan kiri, bukan pengganti audiometri di dokter THT.',
};

export default function TesPendengaranPage() {
  return (
    <AppShell currentPath="/app/tes-pendengaran">
      <HearingScreeningScreen />
    </AppShell>
  );
}
