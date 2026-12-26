import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { SimpleLogScreen } from '@/presentation/health-logs/simple-log-screen';
import { SLEEP_LOG } from '@/presentation/health-logs/simple-log-configs';

export const metadata: Metadata = {
  title: 'Catatan Tidur — BantuSehat',
  description: 'Catat lama dan kualitas tidur.',
};

export default function LogTidurPage() {
  return (
    <AppShell currentPath="/app/log-tidur">
      <SimpleLogScreen config={SLEEP_LOG} />
    </AppShell>
  );
}
