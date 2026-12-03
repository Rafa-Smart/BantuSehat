import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { GlucoseLogScreen } from '@/presentation/health-logs/glucose-log-screen';

export const metadata: Metadata = {
  title: 'Log Gula Darah & HbA1c — BantuSehat',
  description: 'Catat gula darah puasa, sewaktu, 2 jam pascamakan, dan HbA1c.',
};

export default function LogGulaDarahPage() {
  return (
    <AppShell currentPath="/app/log-gula-darah" title="Log Gula Darah">
      <GlucoseLogScreen />
    </AppShell>
  );
}
