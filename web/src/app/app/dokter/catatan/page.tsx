import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { DoctorDashboard } from '@/presentation/community/doctor-dashboard';

export const metadata: Metadata = { title: 'Catatan Pasien — BantuSehat' };
export default function DoctorNotesPage() {
  return <AppShell currentPath="/app/dokter/catatan"><DoctorDashboard section="notes" /></AppShell>;
}
