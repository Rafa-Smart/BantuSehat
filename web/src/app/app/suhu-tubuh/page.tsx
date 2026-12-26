import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { SimpleLogScreen } from '@/presentation/health-logs/simple-log-screen';
import { TEMPERATURE_LOG } from '@/presentation/health-logs/simple-log-configs';

export const metadata: Metadata = {
  title: 'Catatan Suhu Tubuh — BantuSehat',
  description: 'Catat suhu tubuh dan lihat artinya.',
};

export default function SuhuTubuhPage() {
  return (
    <AppShell currentPath="/app/suhu-tubuh">
      <SimpleLogScreen config={TEMPERATURE_LOG} />
    </AppShell>
  );
}
