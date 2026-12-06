'use client';

import { useState, type FormEvent } from 'react';
import {
  updateMedicalProfile,
  type MedicalProfileData,
} from '@/data/profile/medical-profile-client';

interface MedicalProfileFormProps {
  initial: MedicalProfileData;
  onSaved?: (updated: MedicalProfileData) => void;
  onSkip?: () => Promise<void> | void;
  compact?: boolean;
}

function splitCsv(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function MedicalProfileForm({
  initial,
  onSaved,
  onSkip,
  compact = false,
}: MedicalProfileFormProps) {
  const [fullName, setFullName] = useState(initial.full_name || '');
  const [birthDate, setBirthDate] = useState(initial.birth_date || '');
  const [gender, setGender] = useState<'male' | 'female' | ''>(initial.gender || '');
  const [address, setAddress] = useState(initial.address || '');
  const [phone, setPhone] = useState(initial.phone || '');
  const [emergencyContact, setEmergencyContact] = useState(initial.emergency_contact || '');
  const [allergies, setAllergies] = useState(initial.allergies.join(', '));
  const [chronicConditions, setChronicConditions] = useState(initial.chronic_conditions.join(', '));
  const [regularMedications, setRegularMedications] = useState(initial.regular_medications.join(', '));
  const [nik, setNik] = useState(initial.nik || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setStatus('');
    try {
      const saved = await updateMedicalProfile({
        full_name: fullName.trim(),
        birth_date: birthDate.trim() || null,
        gender: gender === 'male' || gender === 'female' ? gender : null,
        address: address.trim() || null,
        phone: phone.trim() || null,
        emergency_contact: emergencyContact.trim() || null,
        allergies: splitCsv(allergies),
        chronic_conditions: splitCsv(chronicConditions),
        regular_medications: splitCsv(regularMedications),
        nik: nik.trim() || null,
      });
      setStatus('Profil medis tersimpan dan terenkripsi.');
      onSaved?.(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil medis.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className={`grid gap-3 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 md:grid-cols-2'}`}>
        <label className="block text-xs font-semibold text-slate-700">
          Nama lengkap
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Belum diisi"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Tanggal lahir
          <input
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Jenis kelamin
          <select
            value={gender}
            onChange={(e) => setGender(e.target.value as 'male' | 'female' | '')}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 bg-white"
          >
            <option value="">Belum diisi</option>
            <option value="male">Laki-laki</option>
            <option value="female">Perempuan</option>
          </select>
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          NIK (16 digit, opsional)
          <input
            type="text"
            inputMode="numeric"
            maxLength={16}
            value={nik}
            onChange={(e) => setNik(e.target.value)}
            placeholder="Belum diisi (opsional)"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Nomor telepon
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Belum diisi"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Kontak darurat
          <input
            type="text"
            value={emergencyContact}
            onChange={(e) => setEmergencyContact(e.target.value)}
            placeholder="Nama & nomor — Belum diisi"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
          />
        </label>
      </div>

      <label className="block text-xs font-semibold text-slate-700">
        Alamat
        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Belum diisi"
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
        />
      </label>

      <div className="grid gap-3 grid-cols-1 md:grid-cols-3">
        <label className="block text-xs font-semibold text-slate-700">
          Alergi (pisahkan koma)
          <input
            type="text"
            value={allergies}
            onChange={(e) => setAllergies(e.target.value)}
            placeholder="Belum diisi"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Penyakit/kondisi kronis
          <input
            type="text"
            value={chronicConditions}
            onChange={(e) => setChronicConditions(e.target.value)}
            placeholder="Belum diisi"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Obat rutin
          <input
            type="text"
            value={regularMedications}
            onChange={(e) => setRegularMedications(e.target.value)}
            placeholder="Belum diisi"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
          />
        </label>
      </div>

      {error && <p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}
      {status && <p role="status" className="text-xs font-semibold text-emerald-700">{status}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          {saving ? 'Menyimpan...' : 'Simpan Profil Medis'}
        </button>
        {onSkip && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSkip()}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Lewati dulu
          </button>
        )}
      </div>
    </form>
  );
}
