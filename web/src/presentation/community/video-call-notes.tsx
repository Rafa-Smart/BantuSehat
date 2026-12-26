'use client';

import type { Appointment } from '@/composition/community';
import { ConsultationNoteEditor } from './consultation-note-editor';

interface VideoCallNotesProps {
  appointment: Appointment;
  isDoctorOwner: boolean;
  doctorNote: string;
  setDoctorNote: (value: string) => void;
  shareNote: boolean;
  setShareNote: (value: boolean) => void;
  savingNote: boolean;
  onSaveNote: () => void | Promise<void>;
}

export function ComplaintPanel({ appointment, isDoctorOwner }: { appointment: Appointment; isDoctorOwner: boolean }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-bold text-navy-900">{isDoctorOwner ? 'Keluhan Pasien' : 'Keluhan Anda'}</h3>
      {appointment.note ? (
        <p className="whitespace-pre-wrap rounded-xl bg-sky-50/70 p-3 text-sm leading-relaxed text-text-body">{appointment.note}</p>
      ) : (
        <p className="rounded-xl bg-slate-50 p-3 text-sm text-text-muted">Pasien tidak menuliskan keluhan saat membuat janji.</p>
      )}
    </div>
  );
}

export function VideoCallNotes({ appointment, isDoctorOwner, doctorNote, setDoctorNote, shareNote, setShareNote, savingNote, onSaveNote }: VideoCallNotesProps) {
  if (isDoctorOwner) {
    return (
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-navy-900">Catatan Klinis</h3>
        <ConsultationNoteEditor note={doctorNote} onNoteChange={setDoctorNote} share={shareNote} onShareChange={setShareNote} saving={savingNote} onSave={onSaveNote} rows={9} />
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-bold text-navy-900">Catatan Dokter</h3>
      {appointment.doctor_note ? (
        <p className="whitespace-pre-wrap rounded-xl border border-teal-100 bg-teal-50/60 p-3 text-sm leading-relaxed text-teal-950">{appointment.doctor_note}</p>
      ) : (
        <p className="rounded-xl bg-slate-50 p-3 text-sm text-text-muted">Dokter belum membagikan catatan. Catatan yang dikirim dokter akan muncul di sini.</p>
      )}
    </div>
  );
}
