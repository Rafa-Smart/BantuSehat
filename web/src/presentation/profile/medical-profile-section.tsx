'use client';

import { useEffect, useState } from 'react';
import { getMedicalProfile, type MedicalProfileData } from '@/data/profile/medical-profile-client';
import { MedicalProfileForm } from './medical-profile-form';

export function MedicalProfileSection() {
  const [profile, setProfile] = useState<MedicalProfileData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    getMedicalProfile()
      .then((data) => { if (mounted) setProfile(data); })
      .catch((err) => { if (mounted) setError(err instanceof Error ? err.message : 'Profil medis belum dapat dimuat.'); });
    return () => { mounted = false; };
  }, []);

  return (
    <section
      aria-labelledby="medical-profile-heading"
      className="col-span-12 rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 id="medical-profile-heading" className="text-base font-bold text-slate-900">
            Profil Medis &amp; Identitas Pasien
          </h3>
          <p className="text-xs text-slate-500">
            Data yang belum diisi tetap berstatus “Belum diisi” dan tidak dikarang. Perubahan profil otomatis terbaca pada QR SOAP aktif sesuai pilihan berbagi Anda.
          </p>
        </div>
        {profile?.medical_profile_updated_at && (
          <span className="text-xs text-slate-500">
            Diperbarui: {new Date(profile.medical_profile_updated_at).toLocaleString('id-ID')}
          </span>
        )}
      </div>
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
      {!profile && !error && <p className="text-xs text-slate-500">Memuat profil medis…</p>}
      {profile && <MedicalProfileForm initial={profile} onSaved={setProfile} />}
    </section>
  );
}
