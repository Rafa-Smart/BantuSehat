'use client';

import { EmergencyContactsManager } from '../sos/emergency-contacts-manager';
import { MedicalTagSelector } from './medical-tag-selector';
import type { MedicalDraft } from './use-medical-profile-draft';

export const MEDICAL_STEPS = [
  { id: 'identitas', label: 'Identitas', title: 'Identitas dasar', hint: 'Nama dan tanggal lahir membantu menyesuaikan informasi kesehatan Anda.' },
  { id: 'kontak', label: 'Kontak', title: 'Kontak & alamat', hint: 'Nomor HP terhubung ke pengingat Telegram. Kontak darurat berguna saat kondisi mendesak.' },
  { id: 'alergi', label: 'Alergi', title: 'Riwayat alergi', hint: 'Alergi obat, makanan, atau pemicu lain.' },
  { id: 'kondisi', label: 'Kondisi', title: 'Penyakit atau kondisi kronis', hint: 'Kondisi yang sedang atau pernah Anda alami.' },
  { id: 'obat', label: 'Obat rutin', title: 'Obat yang rutin dikonsumsi', hint: 'Cari dari katalog obat atau tambahkan sendiri.' },
] as const;

export const FIELD_CLASS =
  'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100';

interface StepProps {
  draft: MedicalDraft;
  set: <K extends keyof MedicalDraft>(key: K, value: MedicalDraft[K]) => void;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-semibold text-slate-700">
      {label}
      {children}
      {hint ? <span className="mt-1 block text-[11px] font-normal text-slate-500">{hint}</span> : null}
    </label>
  );
}

function IdentityStep({ draft, set }: StepProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Field label="Nama lengkap">
          <input type="text" value={draft.fullName} onChange={(e) => set('fullName', e.target.value)} placeholder="Belum diisi" className={FIELD_CLASS} />
        </Field>
      </div>
      <Field label="Tanggal lahir">
        <input type="date" value={draft.birthDate} onChange={(e) => set('birthDate', e.target.value)} className={FIELD_CLASS} />
      </Field>
      <div>
        <span className="block text-xs font-semibold text-slate-700">Jenis kelamin</span>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {([['male', 'Laki-laki'], ['female', 'Perempuan']] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={draft.gender === value}
              onClick={() => set('gender', draft.gender === value ? '' : value)}
              className={`min-h-11 cursor-pointer rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${draft.gender === value ? 'border-sky-600 bg-sky-50 text-sky-900 ring-2 ring-sky-200' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="sm:col-span-2">
        <Field label="NIK (16 digit, opsional)">
          <input type="text" inputMode="numeric" maxLength={16} value={draft.nik} onChange={(e) => set('nik', e.target.value.replace(/\D/g, ''))} placeholder="Belum diisi" className={FIELD_CLASS} />
        </Field>
      </div>
    </div>
  );
}

function ContactStep({ draft, set }: StepProps) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nomor HP (terdaftar di Telegram)" hint="Otomatis terhubung dengan pengingat obat & luka di Telegram.">
          <input type="tel" value={draft.phone} onChange={(e) => set('phone', e.target.value)} placeholder="081234567890 atau +6281234567890" className={FIELD_CLASS} />
        </Field>
        <Field label="Alamat">
          <input type="text" value={draft.address} onChange={(e) => set('address', e.target.value)} placeholder="Belum diisi" className={FIELD_CLASS} />
        </Field>
      </div>
      <Field label="Ringkasan kontak darurat utama">
        <input type="text" value={draft.emergencyContact} onChange={(e) => set('emergencyContact', e.target.value)} placeholder="Nama & nomor — terisi otomatis dari daftar di bawah" className={FIELD_CLASS} />
      </Field>
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <EmergencyContactsManager
          onSaved={(contacts) => {
            const first = contacts[0];
            if (first) set('emergencyContact', `${first.name} (${first.phone})`);
          }}
        />
      </div>
    </div>
  );
}

export function MedicalWizardStep({ step, draft, set }: StepProps & { step: number }) {
  if (step === 0) return <IdentityStep draft={draft} set={set} />;
  if (step === 1) return <ContactStep draft={draft} set={set} />;
  if (step === 2) return <MedicalTagSelector kind="allergy" label="Riwayat Alergi" placeholder="Cari alergi obat/makanan atau ketik sendiri..." values={draft.allergies} onChange={(v) => set('allergies', v)} />;
  if (step === 3) return <MedicalTagSelector kind="condition" label="Penyakit / Kondisi Kronis" placeholder="Cari kondisi medis atau ketik sendiri..." values={draft.chronicConditions} onChange={(v) => set('chronicConditions', v)} />;
  return <MedicalTagSelector kind="medication" label="Obat Rutin" placeholder="Cari nama obat (BPOM/RxTerms) atau ketik sendiri..." values={draft.regularMedications} onChange={(v) => set('regularMedications', v)} />;
}
