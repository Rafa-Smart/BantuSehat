import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import '@/presentation/reminders/reminder-page.css';
import { ReminderScreen } from '@/presentation/reminders/reminder-screen';

export const metadata: Metadata = {
  title: 'Jadwal & Pengingat Terapi — BantuSehat (MediCore AI)',
  description:
    'Pengingat minum obat, jadwal perawatan luka steril, dan pelacakan kepatuhan terapi harian.',
};

export default function PengingatPage() {
  return (
    <AppShell currentPath="/app/pengingat">
      <div className="reminder-page">
        <ReminderScreen />
      </div>
    </AppShell>
  );
}
