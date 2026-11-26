import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { ScannerHubScreen } from '@/presentation/scanner/scanner-hub-screen';

export const metadata: Metadata = {
  title: 'Pindai Kesehatan 3-in-1 — BantuSehat (MediCore AI)',
  description:
    'Pemindaian klinis cerdas untuk hasil laboratorium (LabScan LOINC), lesi kulit (DermaScan Grad-CAM), dan observasi luka (WoundScan).',
};

export default function PindaiPage() {
  return (
    <AppShell currentPath="/app/pindai" title="Pindai Kesehatan">
      <ScannerHubScreen />
    </AppShell>
  );
}
