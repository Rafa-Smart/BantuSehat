import type { Metadata } from 'next';
import { HomeDashboardRepositoryImpl } from '@/composition/home';
import { PatientDashboardClone } from '@/presentation/home/patient-dashboard-clone';
import { AppShell } from '@/presentation/shell/app-shell';

export const metadata: Metadata = {
  title: 'Beranda — BantuSehat (MediCore AI)',
  description:
    'Dashboard ruang kesehatan Anda untuk konsultasi klinis, pemeriksaan lab, kulit, luka, dan radar fasilitas kesehatan.',
};

export default async function AppPage() {
  const repo = new HomeDashboardRepositoryImpl();
  const summary = await repo.getSummary();

  return (
    <AppShell currentPath="/app" title="Beranda">
      <PatientDashboardClone initialSummary={summary} />
    </AppShell>
  );
}
