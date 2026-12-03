import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { FetalMovementCounterScreen } from '@/presentation/health-logs/fetal-movement-counter';

export const metadata: Metadata = {
  title: 'Hitung Gerakan Janin (Count-to-10) — BantuSehat',
  description: 'Penghitung gerakan janin berbasis panduan Buku KIA Kemenkes.',
};

export default function GerakanJaninPage() {
  return (
    <AppShell currentPath="/app/gerakan-janin" title="Hitung Gerakan Janin">
      <FetalMovementCounterScreen />
    </AppShell>
  );
}
