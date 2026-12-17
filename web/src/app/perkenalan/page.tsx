import type { Metadata } from 'next';
import { BinoOnboardingExperience } from '@/presentation/onboarding/bino-onboarding-experience';

export const metadata: Metadata = {
  title: 'Kenalan dengan Bino — BantuSehat',
  description:
    'Pengenalan interaktif BantuSehat bersama karakter Bino sebelum masuk atau mendaftar akun.',
};

export default function PerkenalanPage() {
  return (
    <div className="min-h-dvh bg-canvas-bg">
      <BinoOnboardingExperience />
    </div>
  );
}
