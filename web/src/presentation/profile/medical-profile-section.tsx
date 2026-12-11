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
      className="settings-card p-6 sm:p-7 space-y-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#edf3f5] pb-4">
        <div>
          <span className="inline-flex items-center rounded-full bg-[#eaf6f7] border border-[#d7ecee] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0c5260]">
            Data Klinis Dasar
          </span>
          <h3 id="medical-profile-heading" className="text-base font-extrabold text-[#0b2d3d] tracking-tight mt-1.5">
            Profil Medis &amp; Identitas Pasien
          </h3>
          <p className="text-xs text-[#526e7b] mt-0.5 max-w-3xl leading-relaxed">
            Data yang belum diisi tetap berstatus “Belum diisi” dan tidak dikarang. Perubahan profil otomatis terbaca pada QR SOAP aktif sesuai pilihan berbagi Anda.
          </p>
        </div>
        {profile?.medical_profile_updated_at && (
          <span className="text-[11px] font-semibold text-[#526e7b] bg-[#f5f9fa] border border-[#e1eaef] px-2.5 py-1 rounded-lg">
            Diperbarui: {new Date(profile.medical_profile_updated_at).toLocaleString('id-ID')}
          </span>
        )}
      </div>
      {error && <p role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">{error}</p>}
      {!profile && !error && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 animate-pulse" aria-label="Memuat profil medis">
          <div className="h-14 rounded-xl bg-[#f3f7f8]" />
          <div className="h-14 rounded-xl bg-[#f3f7f8]" />
          <div className="h-14 rounded-xl bg-[#f3f7f8]" />
          <div className="h-14 rounded-xl bg-[#f3f7f8]" />
        </div>
      )}
      {profile && <MedicalProfileForm initial={profile} onSaved={setProfile} />}
    </section>
  );
}
