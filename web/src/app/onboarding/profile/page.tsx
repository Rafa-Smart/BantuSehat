import type { Metadata } from 'next';
import { WorkspacePublicFrame } from '@/presentation/workspace/workspace-public-frame';
import { MedicalProfileOnboardingWizard } from '@/presentation/profile/medical-profile-onboarding-wizard';
import { MedicalProfileOnboardingAside } from '@/presentation/profile/medical-profile-onboarding-aside';

export const metadata: Metadata = {
  title: 'Lengkapi Profil Medis | BantuSehat MediCore AI',
  description: 'Lengkapi profil medis pasien secara bertahap untuk ringkasan SOAP dan pengingat Telegram.',
};

export default function MedicalProfileOnboardingPage() {
  return (
    <div className="min-h-dvh bg-canvas-bg">
      <WorkspacePublicFrame>
        <div className="mx-auto grid max-w-6xl items-start gap-4 lg:grid-cols-[minmax(15rem,.6fr)_minmax(0,1.4fr)] lg:gap-6">
          <MedicalProfileOnboardingAside />
          <MedicalProfileOnboardingWizard />
        </div>
      </WorkspacePublicFrame>
    </div>
  );
}
