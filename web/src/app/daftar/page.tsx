import { AccountPageFrame } from '@/presentation/auth/account-page-frame';
import type { Metadata } from 'next';
import { LoginForm } from '@/presentation/auth/login-form';

export const metadata: Metadata = {
  title: 'Daftar Akun Baru | BantuSehat MediCore AI',
  description:
    'Buat akun BantuSehat baru untuk layanan konsultasi klinis, skrining mandiri, dan integrasi rekam medis digital berstandar Kemenkes RI.',
};

export default function DaftarPage() {
  return (
    <AccountPageFrame label="Memuat formulir pendaftaran">
      <LoginForm initialMode="register" />
    </AccountPageFrame>
  );
}
