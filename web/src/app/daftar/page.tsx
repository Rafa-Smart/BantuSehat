import { AccountPageFrame } from '@/presentation/auth/account-page-frame';
import type { Metadata } from 'next';
import { LoginForm } from '@/presentation/auth/login-form';

export const metadata: Metadata = {
  title: 'Daftar Akun Baru | BantuSehat MediCore AI',
  description:
    'Buat akun BantuSehat untuk konsultasi dengan dokter, tes kesehatan mandiri, dan menyimpan catatan kesehatan Anda.',
};

export default function DaftarPage() {
  return (
    <AccountPageFrame label="Memuat formulir pendaftaran">
      <LoginForm initialMode="register" />
    </AccountPageFrame>
  );
}
