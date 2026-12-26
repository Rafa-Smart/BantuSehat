'use client';

import type { Appointment } from '@/composition/community';

interface PatientSharedNoteProps {
  item: Appointment;
  onToggleSaved: (id: string, saved: boolean) => void | Promise<void>;
}

/** Catatan dokter yang dibagikan ke pasien; pasien dapat menyimpannya sebagai hasil konsultasi. */
export function PatientSharedNote({ item, onToggleSaved }: PatientSharedNoteProps) {
  if (!item.doctor_note) return null;
  const saved = Boolean(item.patient_note_saved_at);
  return (
    <div className="mt-3 rounded-xl border border-teal-100 bg-teal-50/60 px-4 py-3 text-sm text-teal-950">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Catatan Dokter</p>
        <button
          type="button"
          onClick={() => void onToggleSaved(item.id, !saved)}
          aria-pressed={saved}
          className={`min-h-9 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${saved ? 'bg-teal-700 text-white hover:bg-teal-800' : 'border border-teal-300 bg-white text-teal-900 hover:bg-teal-100'}`}
        >
          {saved ? 'Tersimpan ✓' : 'Simpan hasil konsultasi'}
        </button>
      </div>
      <p className="mt-2 whitespace-pre-wrap leading-relaxed">{item.doctor_note}</p>
    </div>
  );
}
