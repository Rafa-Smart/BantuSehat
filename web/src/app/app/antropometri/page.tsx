import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { AnthropometryScreen } from '@/presentation/health-logs/anthropometry-screen';

export const metadata: Metadata = {
  title: 'Antropometri Dewasa (IMT & Lingkar Perut) — BantuSehat',
  description: 'Hitung IMT Asia-Pasifik dan lingkar perut risiko sentral Kemenkes.',
};

export default function AntropometriPage() {
  return (
    <AppShell currentPath="/app/antropometri" title="Antropometri Dewasa">
      <AnthropometryScreen />
    </AppShell>
  );
}
