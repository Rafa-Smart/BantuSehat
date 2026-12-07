'use client';

import { useEffect, useState } from 'react';
import {
  getMedicalProfile,
  skipMedicalProfileOnboarding,
  updateMedicalProfile,
  type MedicalProfileData,
} from '@/data/profile/medical-profile-client';
import { FrostedGlassCard } from '../components/frosted-glass-card';
import { EmergencyContactsManager } from '../sos/emergency-contacts-manager';
import { MedicalTagSelector } from './medical-tag-selector';

const TOTAL_STEPS = 7;

const STEP_META = [
  {
    title: 'Siapa nama lengkap Anda?',
    subtitle: 'Nama ini digunakan untuk mempersonalisasi ringkasan SOAP dan rujukan dokter.',
  },
  {
    title: 'Tanggal lahir & jenis kelamin',
    subtitle: 'Membantu AI menghitung usia dan konteks klinis secara akurat.',
  },
  {
    title: 'Nomor HP Pasien (Terdaftar di Telegram)',
    subtitle: 'Nomor ini sekaligus terhubung ke pengingat minum obat dan perawatan luka di Telegram.',
  },
  {
    title: 'Kontak darurat & alamat',
    subtitle: 'Opsional — berguna saat kondisi darurat atau saat Anda membagikan ringkasan medis.',
  },
  {
    title: 'Apakah Anda memiliki alergi?',
    subtitle: 'Pilih dari saran katalog medis, atau ketik sendiri lalu klik + Tambah.',
  },
  {
    title: 'Penyakit atau kondisi kronis?',
    subtitle: 'Pilih kondisi yang sedang atau pernah Anda alami, atau tambahkan sendiri.',
  },
  {
    title: 'Obat yang rutin dikonsumsi?',
    subtitle: 'Cari dari database obat BPOM/RxTerms, pilih cepat, atau tambahkan manual.',
  },
] as const;

export function MedicalProfileOnboardingWizard() {
  const [loading, setLoading] = useState(true);
  const [initial, setInitial] = useState<MedicalProfileData | null>(null);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');

  const [fullName, setFullName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | ''>('');
  const [phone, setPhone] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [address, setAddress] = useState('');
  const [allergies, setAllergies] = useState<string[]>([]);
  const [chronicConditions, setChronicConditions] = useState<string[]>([]);
  const [regularMedications, setRegularMedications] = useState<string[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const getRedirectTarget = () => {
    if (typeof window === 'undefined') return '/app';
    const params = new URLSearchParams(window.location.search);
    return params.get('redirect') || '/app';
  };

  useEffect(() => {
    let active = true;
    getMedicalProfile()
      .then((data) => {
        if (!active) return;
        if (!data.needs_onboarding) {
          window.location.replace(getRedirectTarget());
          return;
        }
        setInitial(data);
        setFullName(data.full_name || '');
        setBirthDate(data.birth_date || '');
        setGender(data.gender || '');
        setPhone(data.phone || '');
        setEmergencyContact(data.emergency_contact || '');
        setAddress(data.address || '');
        setAllergies(data.allergies || []);
        setChronicConditions(data.chronic_conditions || []);
        setRegularMedications(data.regular_medications || []);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const hasAnyFilled = () =>
    Boolean(
      fullName.trim() ||
        birthDate.trim() ||
        gender ||
        phone.trim() ||
        emergencyContact.trim() ||
        address.trim() ||
        allergies.length ||
        chronicConditions.length ||
        regularMedications.length,
    );

  const finishAndSave = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (hasAnyFilled()) {
        await updateMedicalProfile({
          full_name: fullName.trim(),
          birth_date: birthDate.trim() || null,
          gender: gender === 'male' || gender === 'female' ? gender : null,
          address: address.trim() || null,
          phone: phone.trim() || null,
          emergency_contact: emergencyContact.trim() || null,
          allergies,
          chronic_conditions: chronicConditions,
          regular_medications: regularMedications,
          nik: initial?.nik ?? null,
        });
      } else {
        await skipMedicalProfileOnboarding();
      }
      window.location.assign(getRedirectTarget());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil medis.');
      setBusy(false);
    }
  };

  const skipAll = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await skipMedicalProfileOnboarding();
    } finally {
      window.location.assign(getRedirectTarget());
    }
  };

  const goNext = () => {
    if (step >= TOTAL_STEPS - 1) {
      void finishAndSave();
      return;
    }
    setDirection('forward');
    setStep((s) => s + 1);
  };

  const goBack = () => {
    if (step <= 0) return;
    setDirection('backward');
    setStep((s) => s - 1);
  };

  if (loading) {
    return (
      <FrostedGlassCard className="p-8 text-center text-xs text-slate-600 animate-slide-in-right">
        Menyiapkan profil medis Anda...
      </FrostedGlassCard>
    );
  }

  const meta = STEP_META[step] ?? STEP_META[0];
  const progressPct = Math.round(((step + 1) / TOTAL_STEPS) * 100);

  return (
    <FrostedGlassCard className="p-6 sm:p-8 space-y-6 overflow-hidden animate-slide-in-right">
      {/* Header & Progress */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-teal-800 border border-teal-200">
            Langkah {step + 1} dari {TOTAL_STEPS}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => void skipAll()}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline underline-offset-2"
          >
            Lewati semua
          </button>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Animated Step Body */}
      <div
        key={step}
        className={`space-y-5 ${
          direction === 'forward' ? 'animate-slide-in-right' : 'animate-slide-in-left'
        }`}
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{meta.title}</h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-600">{meta.subtitle}</p>
        </div>

        {step === 0 && (
          <div className="space-y-2">
            <label htmlFor="onb-fullname" className="block text-xs font-semibold text-slate-700">
              Nama lengkap
            </label>
            <input
              id="onb-fullname"
              type="text"
              autoFocus
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="onb-birthdate" className="block text-xs font-semibold text-slate-700">
                Tanggal lahir
              </label>
              <input
                id="onb-birthdate"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">Jenis kelamin</span>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 'male' as const, label: 'Laki-laki' },
                  { value: 'female' as const, label: 'Perempuan' },
                ].map((opt) => {
                  const active = gender === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setGender(opt.value)}
                      className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition-all ${
                        active
                          ? 'border-teal-600 bg-teal-50 text-teal-900 ring-2 ring-teal-200'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-900">
              <strong>1. Nomor HP Pasien (Terdaftar di Telegram)</strong> — Nomor ini langsung disimpan sebagai kontak utama dan siap digunakan untuk pengingat Telegram di Pengaturan.
            </div>
            <label htmlFor="onb-phone" className="block text-xs font-semibold text-slate-700">
              Nomor HP (terdaftar di Telegram)
            </label>
            <input
              id="onb-phone"
              type="tel"
              autoFocus
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="081234567890 atau +6281234567890"
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <EmergencyContactsManager
              compact
              onSaved={(contacts) => {
                const first = contacts[0];
                if (first) {
                  setEmergencyContact(`${first.name} (${first.phone})`);
                }
              }}
            />
            <div className="space-y-2">
              <label htmlFor="onb-emergency" className="block text-xs font-semibold text-slate-700">
                Ringkasan kontak darurat utama (opsional)
              </label>
              <input
                id="onb-emergency"
                type="text"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="Terisi otomatis dari kontak pertama di atas"
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="onb-address" className="block text-xs font-semibold text-slate-700">
                Alamat tempat tinggal
              </label>
              <textarea
                id="onb-address"
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Contoh: Jl. Merdeka No. 12, Jakarta Selatan"
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <MedicalTagSelector
            kind="allergy"
            label="Alergi obat, makanan, atau pemicu lain"
            placeholder="Ketik nama alergi (mis. Penisilin, Udang) lalu klik + Tambah"
            values={allergies}
            onChange={setAllergies}
          />
        )}

        {step === 5 && (
          <MedicalTagSelector
            kind="condition"
            label="Penyakit / kondisi kronis"
            placeholder="Ketik kondisi (mis. Hipertensi, Asma) lalu klik + Tambah"
            values={chronicConditions}
            onChange={setChronicConditions}
          />
        )}

        {step === 6 && (
          <MedicalTagSelector
            kind="medication"
            label="Obat rutin yang sedang dikonsumsi"
            placeholder="Ketik nama obat (mis. Metformin) lalu klik + Tambah"
            values={regularMedications}
            onChange={setRegularMedications}
          />
        )}
      </div>

      {error && (
        <p role="alert" className="text-xs font-semibold text-rose-700">
          {error}
        </p>
      )}

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/70">
        <div className="flex items-center gap-2">
          {step > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={goBack}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              ← Kembali
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={goNext}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            {step === TOTAL_STEPS - 1 ? 'Lewati & selesai' : 'Lewati langkah ini'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={goNext}
            className="rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
          >
            {busy
              ? 'Menyimpan...'
              : step === TOTAL_STEPS - 1
                ? 'Simpan & Masuk'
                : 'Lanjut →'}
          </button>
        </div>
      </div>

      <p className="text-[11px] text-slate-500 text-center">
        Seluruh data dienkripsi AES-256-GCM dan dapat diubah kapan saja melalui menu Pengaturan.
      </p>
    </FrostedGlassCard>
  );
}
