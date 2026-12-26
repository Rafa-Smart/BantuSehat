import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { SimpleLogScreen } from '@/presentation/health-logs/simple-log-screen';

export const metadata: Metadata = {
  title: 'Catatan Saturasi Oksigen — BantuSehat',
  description: 'Catat kadar oksigen darah dari oksimeter.',
};

export default function SaturasiOksigenPage() {
  return (
    <AppShell currentPath="/app/saturasi-oksigen">
      <SimpleLogScreen kind="spo2_log" />
    </AppShell>
  );
}
