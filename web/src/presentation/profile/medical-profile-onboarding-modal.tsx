'use client';

import { useEffect, useState } from 'react';
import {
  getMedicalProfile,
  skipMedicalProfileOnboarding,
  type MedicalProfileData,
} from '@/data/profile/medical-profile-client';
import { MedicalProfileForm } from './medical-profile-form';

export function MedicalProfileOnboardingModal() {
  const [profile, setProfile] = useState<MedicalProfileData | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    getMedicalProfile()
      .then((data) => {
        if (mounted && data.needs_onboarding) {
          setProfile(data);
          setOpen(true);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  if (!open || !profile) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="medical-onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl space-y-4 my-8">
        <div>
          <h2 id="medical-onboarding-title" className="text-lg font-bold text-slate-900">
            Lengkapi Profil Medis Anda (Opsional)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Data ini membantu mengisi dokumen SOAP dan informasi berbagi dokter. Anda dapat melewatinya sekarang dan melengkapinya kapan saja di Pengaturan.
          </p>
        </div>
        <MedicalProfileForm
          initial={profile}
          compact
          onSaved={() => setOpen(false)}
          onSkip={async () => {
            try {
              await skipMedicalProfileOnboarding();
            } finally {
              setOpen(false);
            }
          }}
        />
      </div>
    </div>
  );
}
