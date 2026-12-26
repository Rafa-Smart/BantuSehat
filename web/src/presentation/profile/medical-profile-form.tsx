'use client';

import { useState } from 'react';
import type { MedicalProfileData } from '@/composition/profile';
import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { MEDICAL_STEPS, MedicalWizardStep } from './medical-wizard-steps';
import { useMedicalProfileDraft } from './use-medical-profile-draft';

interface MedicalProfileFormProps {
  initial: MedicalProfileData;
  onSaved?: (updated: MedicalProfileData) => void;
}

const BTN = 'min-h-11 cursor-pointer rounded-xl px-5 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50';

/** Wizard profil medis di Pengaturan: 5 langkah, disimpan sekaligus di langkah terakhir. */
export function MedicalProfileForm({ initial, onSaved }: MedicalProfileFormProps) {
  const [step, setStep] = useState(0);
  const { draft, set, saving, error, status, save } = useMedicalProfileDraft(initial, onSaved);
  const meta = MEDICAL_STEPS[step] ?? MEDICAL_STEPS[0];
  const last = step === MEDICAL_STEPS.length - 1;

  return (
    <div className="space-y-5">
      <ol aria-label="Langkah profil medis" className="flex gap-2 overflow-x-auto pb-1">
        {MEDICAL_STEPS.map((item, index) => {
          const active = index === step;
          const done = index < step;
          return (
            <li key={item.id} className="min-w-0 flex-1">
              <button
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => setStep(index)}
                className={`flex w-full cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors ${active ? 'border-sky-600 bg-sky-50 text-sky-900' : done ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
              >
                <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] ${active ? 'bg-sky-700 text-white' : done ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{done ? '✓' : index + 1}</span>
                <span className="hidden truncate sm:inline">{item.label}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="space-y-1">
        <p className="text-xs font-semibold text-sky-800">Langkah {step + 1} dari {MEDICAL_STEPS.length}</p>
        <h4 className="text-lg font-bold text-navy-900">{meta.title}</h4>
        <p className="text-sm text-text-muted">{meta.hint}</p>
      </div>

      <div key={meta.id}>
        <MedicalWizardStep step={step} draft={draft} set={set} />
      </div>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">{error}</p>}
      {status && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">{status}</p>}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <button type="button" disabled={step === 0 || saving} onClick={() => setStep(step - 1)} className={`${BTN} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>
          ← Kembali
        </button>
        {last ? (
          <button type="button" disabled={saving} onClick={() => void save()} className={`${BTN} bg-navy-900 text-white hover:bg-navy-800`}>
            {saving ? <><BusySkeleton /> Menyimpan...</> : 'Simpan Profil Medis'}
          </button>
        ) : (
          <button type="button" onClick={() => setStep(step + 1)} className={`${BTN} bg-navy-900 text-white hover:bg-navy-800`}>
            Lanjut →
          </button>
        )}
      </div>
    </div>
  );
}
