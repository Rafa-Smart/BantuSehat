import type { Metadata } from 'next';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';
import { MedicalProfileOnboardingWizard } from '@/presentation/profile/medical-profile-onboarding-wizard';

export const metadata: Metadata = {
  title: 'Lengkapi Profil Medis | BantuSehat MediCore AI',
  description:
    'Lengkapi profil medis pasien secara bertahap dan terenkripsi untuk ringkasan SOAP dan pengingat Telegram.',
};

export default function MedicalProfileOnboardingPage() {
  return (
    <GlassBackdrop className="flex min-h-dvh flex-col justify-center items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-2xl my-auto">
        <MedicalProfileOnboardingWizard />
      </div>
    </GlassBackdrop>
  );
}
