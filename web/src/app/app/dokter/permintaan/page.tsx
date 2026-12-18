import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { DoctorDashboard } from '@/presentation/community/doctor-dashboard';

export const metadata: Metadata = { title: 'Permintaan Konsultasi — BantuSehat' };
export default function DoctorRequestsPage() {
  return <AppShell currentPath="/app/dokter/permintaan"><DoctorDashboard section="requests" /></AppShell>;
}
