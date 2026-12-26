import { communityJson, communityRequest, type Appointment } from '@/composition/community';
import { saveConsultationNote } from './consultation-note-actions';
import type { VideoCallSession } from './use-video-call';

export async function saveDoctorNote(session: VideoCallSession, appointmentId: string) {
  const { savingNote, setSavingNote, setMessage, doctorNote, shareNote, setAppointment } = session;
  if (savingNote) return;
  setSavingNote(true);
  setMessage('');
  try {
    const updated = await saveConsultationNote(appointmentId, doctorNote, shareNote);
    setAppointment((prev) => (prev ? { ...prev, doctor_note: updated.doctor_note, doctor_note_shared: updated.doctor_note_shared } : prev));
    setMessage(shareNote ? 'Catatan tersimpan dan dikirim ke pasien.' : 'Catatan klinis tersimpan.');
  } catch (cause) {
    setMessage(cause instanceof Error ? cause.message : 'Catatan klinis gagal disimpan.');
  } finally {
    setSavingNote(false);
  }
}

export async function markCompleted(session: VideoCallSession, appointmentId: string) {
  const { completing, setCompleting, setMessage, leave, setAppointment } = session;
  if (completing) return;
  if (!window.confirm('Tandai konsultasi ini selesai? Ruang video akan ditutup.')) return;
  setCompleting(true);
  try {
    const updated = await communityRequest<Appointment>(
      `/appointments/${appointmentId}/action`,
      communityJson('POST', { action: 'complete' }),
    );
    await leave();
    setAppointment((prev) => (prev ? { ...prev, status: updated.status } : prev));
    setMessage('Konsultasi ditandai selesai.');
  } catch (cause) {
    setMessage(cause instanceof Error ? cause.message : 'Gagal menandai konsultasi selesai.');
  } finally {
    setCompleting(false);
  }
}
