import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { HearingScreeningScreen } from '@/presentation/hearing/hearing-screening-screen';

export const metadata: Metadata = {
  title: 'Skrining Pendengaran — BantuSehat',
  description: 'Skrining indikatif nada murni (pure-tone) tidak terkalibrasi, bukan audiometri klinis.',
};

export default function TesPendengaranPage() {
  return (
    <AppShell currentPath="/app/tes-pendengaran" title="Skrining Pendengaran">
      <HearingScreeningScreen />
    </AppShell>
  );
}
