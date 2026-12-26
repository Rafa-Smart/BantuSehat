import type { Metadata } from 'next';
import { AppShell } from '@/presentation/shell/app-shell';
import { CognitiveScreeningScreen } from '@/presentation/cognitive/cognitive-screening-screen';

export const metadata: Metadata = {
  title: 'Pemantauan Kognitif — BantuSehat',
  description: 'Latihan & pemantauan kognitif non-diagnostik (waktu reaksi, ingat kata, urutan angka).',
};

export default async function PemantauanKognitifPage({ searchParams }: { searchParams: Promise<{ tes?: string }> }) {
  const { tes } = await searchParams;
  return (
    <AppShell currentPath="/app/pemantauan-kognitif">
      <CognitiveScreeningScreen initialTask={tes} />
    </AppShell>
  );
}
