import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { BpLogScreen } from '@/presentation/health-logs/bp-log-screen';

export const metadata: Metadata = {
  title: 'Log Tekanan Darah Rumahan — BantuSehat',
  description: 'Catat dan pantau tren tekanan darah rumahan sesuai ambang PERHI/ESC.',
};

export default function LogTekananDarahPage() {
  return (
    <AppShell currentPath="/app/log-tekanan-darah" title="Log Tekanan Darah">
      <BpLogScreen />
    </AppShell>
  );
}
