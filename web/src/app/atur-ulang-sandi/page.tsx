import { AccountPageFrame } from '@/presentation/auth/account-page-frame';
import type { Metadata } from 'next';
import { ResetPasswordForm } from '@/presentation/auth/reset-password-form';

export const metadata: Metadata = {
  title: 'Atur Ulang Kata Sandi | BantuSehat MediCore AI',
  description: 'Atur ulang kata sandi akun BantuSehat Anda dengan kata sandi baru yang aman.',
};

export default function AturUlangSandiPage() {
  return (
    <AccountPageFrame label="Memuat formulir kata sandi baru">
      <ResetPasswordForm />
    </AccountPageFrame>
  );
}
