import { AccountPageFrame } from '@/presentation/auth/account-page-frame';
import type { Metadata } from 'next';
import { RecoverPasswordForm } from '@/presentation/auth/recover-password-form';

export const metadata: Metadata = {
  title: 'Pemulihan Kata Sandi | BantuSehat MediCore AI',
  description:
    'Minta tautan untuk mengatur ulang kata sandi akun BantuSehat Anda.',
};

export default function LupaSandiPage() {
  return (
    <AccountPageFrame label="Memuat formulir pemulihan">
      <RecoverPasswordForm />
    </AccountPageFrame>
  );
}
