import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { BodyTimelineScreen } from '@/presentation/health-logs/body-timeline-screen';

export const metadata: Metadata = {
  title: 'Linimasa Tubuh — BantuSehat',
  description: 'Lihat catatan tubuh Anda per tanggal dan status tiap hari.',
};

export default function LinimasaTubuhPage() {
  return (
    <AppShell currentPath="/app/linimasa-tubuh">
      <BodyTimelineScreen />
    </AppShell>
  );
}
