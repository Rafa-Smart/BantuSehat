import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { DoctorDashboard } from '@/presentation/community/doctor-dashboard';

export const metadata: Metadata = { title: 'Kalender Jadwal — BantuSehat' };
export default function DoctorSchedulePage() {
  return <AppShell currentPath="/app/dokter/jadwal"><DoctorDashboard section="schedule" /></AppShell>;
}
