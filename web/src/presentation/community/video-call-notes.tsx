'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import type { Appointment } from '@/composition/community';

interface VideoCallNotesProps {
  appointment: Appointment;
  isDoctorOwner: boolean;
  doctorNote: string;
  setDoctorNote: (value: string) => void;
  savingNote: boolean;
  onSaveNote: () => void | Promise<void>;
}

export function VideoCallNotes({ appointment, isDoctorOwner, doctorNote, setDoctorNote, savingNote, onSaveNote }: VideoCallNotesProps) {
  return (
    <>
    {appointment && (isDoctorOwner || appointment.note || appointment.doctor_note) && (
      <div className="grid gap-4 md:grid-cols-2">
        {appointment.note && (
          <section className="rounded-[24px] border border-sky-100 bg-white p-5">
            <h2 className="text-sm font-bold text-navy-900">
              {isDoctorOwner ? 'Keluhan Pasien' : 'Keluhan Anda'}
            </h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-text-body">
              {appointment.note}
            </p>
          </section>
        )}
        {isDoctorOwner ? (
          <section className="rounded-[24px] border border-sky-100 bg-white p-5">
            <h2 className="text-sm font-bold text-navy-900">Catatan Klinis Dokter</h2>
            <textarea
              rows={3}
              maxLength={5000}
              value={doctorNote}
              onChange={(event) => setDoctorNote(event.target.value)}
              placeholder="Catat ringkasan anamnesis, edukasi, atau tindak lanjut pasien…"
              className="mt-2 w-full rounded-xl border border-sky-200 bg-sky-50/40 p-3 text-sm text-navy-900 outline-none focus:border-sky-500"
            />
            <button
              type="button"
              disabled={savingNote}
              onClick={() => void onSaveNote()}
              className="mt-3 rounded-full bg-navy-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {savingNote ? <><BusySkeleton /> Menyimpan…</> : 'Simpan Catatan Klinis'}
            </button>
          </section>
        ) : (
          appointment.doctor_note && (
            <section className="rounded-[24px] border border-teal-100 bg-teal-50/60 p-5">
              <h2 className="text-sm font-bold text-teal-900">Catatan Klinis Dokter</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-teal-950">
                {appointment.doctor_note}
              </p>
            </section>
          )
        )}
      </div>
    )}
    </>
  );
}
