'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { useState, type FormEvent } from 'react';
import {
  updateMedicalProfile,
  type MedicalProfileData,
} from '@/composition/profile';
import { EmergencyContactsManager } from '../sos/emergency-contacts-manager';
import { MedicalTagSelector } from './medical-tag-selector';

interface MedicalProfileFormProps {
  initial: MedicalProfileData;
  onSaved?: (updated: MedicalProfileData) => void;
  onSkip?: () => Promise<void> | void;
  compact?: boolean;
}

interface MedicalBasicFieldsProps {
  fullName: string; setFullName: (v: string) => void;
  birthDate: string; setBirthDate: (v: string) => void;
  gender: 'male' | 'female' | ''; setGender: (v: 'male' | 'female' | '') => void;
  phone: string; setPhone: (v: string) => void;
  emergencyContact: string; setEmergencyContact: (v: string) => void;
  address: string; setAddress: (v: string) => void;
  nik: string; setNik: (v: string) => void;
  compact: boolean;
}

function MedicalBasicFields({ fullName, setFullName, birthDate, setBirthDate, gender, setGender, phone, setPhone, emergencyContact, setEmergencyContact, address, setAddress, nik, setNik, compact }: MedicalBasicFieldsProps) {
  return (
    <div className={`grid gap-3.5 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 md:grid-cols-2'}`}>
      <label className="block text-xs font-semibold text-slate-700">
        Nama lengkap
        <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Belum diisi" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900" />
      </label>
      <label className="block text-xs font-semibold text-slate-700">
        Tanggal lahir
        <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900" />
      </label>
      <label className="block text-xs font-semibold text-slate-700">
        Jenis kelamin
        <select value={gender} onChange={(e) => setGender(e.target.value as 'male' | 'female' | '')} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900">
          <option value="">Belum diisi</option>
          <option value="male">Laki-laki</option>
          <option value="female">Perempuan</option>
        </select>
      </label>
      <label className="block text-xs font-semibold text-slate-700">
        Nomor HP Pasien (Terdaftar di Telegram)
        <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="081234567890 atau +6281234567890" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900" />
        <span className="mt-1 block text-[11px] font-normal text-slate-500">Otomatis terhubung dengan pengingat obat &amp; luka di Telegram.</span>
      </label>
      <label className="block text-xs font-semibold text-slate-700">
        Kontak darurat
        <input type="text" value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} placeholder="Nama & nomor — Belum diisi" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900" />
      </label>
      <label className="block text-xs font-semibold text-slate-700">
        Alamat
        <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Belum diisi" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900" />
      </label>
      <label className="block text-xs font-semibold text-slate-700">
        NIK (16 digit, opsional)
        <input type="text" inputMode="numeric" maxLength={16} value={nik} onChange={(e) => setNik(e.target.value.replace(/\D/g, ''))} placeholder="Belum diisi" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900" />
      </label>
    </div>
  );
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
  const [nik, setNik] = useState(initial.nik || '');
  const [allergies, setAllergies] = useState<string[]>(initial.allergies || []);
  const [chronicConditions, setChronicConditions] = useState<string[]>(
    initial.chronic_conditions || [],
  );
  const [regularMedications, setRegularMedications] = useState<string[]>(
    initial.regular_medications || [],
  );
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
        allergies,
        chronic_conditions: chronicConditions,
        regular_medications: regularMedications,
        nik: nik.trim() || null,
      });
      setStatus('Profil medis tersimpan, terenkripsi, dan tersinkron ke pengingat Telegram.');
      onSaved?.(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil medis.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <MedicalBasicFields
        fullName={fullName} setFullName={setFullName}
        birthDate={birthDate} setBirthDate={setBirthDate}
        gender={gender} setGender={setGender}
        phone={phone} setPhone={setPhone}
        emergencyContact={emergencyContact} setEmergencyContact={setEmergencyContact}
        address={address} setAddress={setAddress}
        nik={nik} setNik={setNik}
        compact={compact}
      />

      <div className="settings-tile p-4">
        <EmergencyContactsManager
          onSaved={(contacts) => {
            const first = contacts[0];
            if (first) {
              setEmergencyContact(`${first.name} (${first.phone})`);
            }
          }}
        />
      </div>

      <div className="settings-tile space-y-4 p-4">
        <MedicalTagSelector
          kind="allergy"
          label="Riwayat Alergi"
          placeholder="Cari alergi obat/makanan atau ketik sendiri..."
          values={allergies}
          onChange={setAllergies}
        />
        <hr className="border-[#e1eaef]" />
        <MedicalTagSelector
          kind="condition"
          label="Penyakit / Kondisi Kronis"
          placeholder="Cari kondisi medis atau ketik sendiri..."
          values={chronicConditions}
          onChange={setChronicConditions}
        />
        <hr className="border-[#e1eaef]" />
        <MedicalTagSelector
          kind="medication"
          label="Obat Rutin"
          placeholder="Cari nama obat (BPOM/RxTerms) atau ketik sendiri..."
          values={regularMedications}
          onChange={setRegularMedications}
        />
      </div>

      {error && <p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}
      {status && <p role="status" className="text-xs font-semibold text-emerald-700">{status}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#0d6873] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0b5360] disabled:opacity-50 transition-colors cursor-pointer active:scale-[0.98]"
        >
          {saving ? <><BusySkeleton /> Menyimpan...</> : 'Simpan Profil Medis'}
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
