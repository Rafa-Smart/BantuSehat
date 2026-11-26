import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AppShell } from '@/presentation/shell/app-shell';
import { SettingsScreenContainer } from '@/presentation/settings/settings-screen-container';

export const metadata: Metadata = {
  title: 'Profil & Pengaturan Akun — BantuSehat (MediCore AI)',
  description:
    'Manajemen multi-akun Google keluarga, preferensi keterbacaan lansia, dan kepatuhan privasi UU PDP No. 27/2022.',
};

export default function PengaturanPage() {
  return (
    <AppShell currentPath="/app/pengaturan" title="Pengaturan">
      <Suspense fallback={<div className="p-8 text-center text-sm text-[#64748B]">Memuat pengaturan akun...</div>}>
        <SettingsScreenContainer />
      </Suspense>
    </AppShell>
  );
}
