import { AccountPageFrame } from '@/presentation/auth/account-page-frame';
import type { Metadata } from 'next';
import { LoginFormFromQuery } from '@/presentation/auth/login-form-from-query';

export const metadata: Metadata = {
  title: 'Masuk | BantuSehat MediCore AI',
  description:
    'Masuk ke akun BantuSehat Anda untuk mengakses konsultasi triase klinis, hasil laboratorium, dan rekam medis SOAP elektronik.',
};

export default function MasukPage() {
  return (
    <AccountPageFrame label="Memuat formulir masuk">
      <LoginFormFromQuery />
    </AccountPageFrame>
  );
}
