import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { DoctorDashboard } from '@/presentation/community/doctor-dashboard';

export const metadata: Metadata = { title: 'Dashboard Dokter — BantuSehat' };
export default function DoctorPage() { return <AppShell currentPath="/app/dokter" title="Dokter"><DoctorDashboard /></AppShell>; }
