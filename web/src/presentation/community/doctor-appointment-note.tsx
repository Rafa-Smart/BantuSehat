'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import type { DoctorDashboardState } from './use-doctor-dashboard';

/** Catatan klinis per janji; terlipat agar kartu tetap ringkas dan mudah dipindai. */
export function DoctorAppointmentNote({ id, dash }: { id: string; dash: DoctorDashboardState }) {
  const { doctorNotes, setDoctorNotes, savingNoteId, saveDoctorNote } = dash;
  const filled = Boolean(doctorNotes[id]?.trim());
  return (
    <details className="group border-t border-sky-100 bg-white px-4 py-3 sm:px-5" open={filled || undefined}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-navy-900">
        <span>Catatan klinis{filled ? ' (terisi)' : ''}</span>
        <span aria-hidden="true" className="text-xs text-text-muted transition-transform group-open:rotate-180">▾</span>
      </summary>
      <label className="mt-3 block text-xs font-bold text-navy-900">
        Ringkasan konsultasi
        <textarea
          rows={3}
          maxLength={5000}
          value={doctorNotes[id] ?? ''}
          onChange={(e) => setDoctorNotes((prev) => ({ ...prev, [id]: e.target.value }))}
          placeholder="Catat ringkasan anamnesis, edukasi, atau saran tindak lanjut…"
          className="mt-1.5 block w-full rounded-xl border border-sky-200 bg-sky-50/30 p-3 text-sm font-normal text-navy-900 outline-none focus:border-sky-500"
        />
      </label>
      <button
        type="button"
        disabled={savingNoteId === id}
        onClick={() => void saveDoctorNote(id)}
        className="mt-3 w-full rounded-full bg-navy-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 sm:w-auto"
      >
        {savingNoteId === id ? <><BusySkeleton /> Menyimpan…</> : 'Simpan catatan klinis'}
      </button>
    </details>
  );
}
