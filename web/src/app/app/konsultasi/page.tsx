import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { PatientConsultationsScreen } from '@/presentation/community/patient-consultations-screen';

export const metadata: Metadata = { title: 'Konsultasi Saya — BantuSehat' };

export default function PatientConsultationsPage() {
  return (
    <AppShell currentPath="/app/konsultasi" title="Konsultasi">
      <PatientConsultationsScreen />
    </AppShell>
  );
}
