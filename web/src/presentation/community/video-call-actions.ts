import { communityJson, communityRequest, type Appointment } from '@/composition/community';
import type { VideoCallSession } from './use-video-call';

export async function saveDoctorNote(session: VideoCallSession, appointmentId: string) {
  const { savingNote, setSavingNote, setMessage, doctorNote, setAppointment } = session;
  if (savingNote) return;
  setSavingNote(true);
  setMessage('');
  try {
    const updated = await communityRequest<Appointment>(
      `/appointments/${appointmentId}/note`,
      communityJson('PATCH', { doctor_note: doctorNote }),
    );
    setAppointment((prev) => (prev ? { ...prev, doctor_note: updated.doctor_note } : prev));
    setMessage('Catatan klinis tersimpan.');
  } catch (cause) {
    setMessage(cause instanceof Error ? cause.message : 'Catatan klinis gagal disimpan.');
  } finally {
    setSavingNote(false);
  }
}

export async function markCompleted(session: VideoCallSession, appointmentId: string) {
  const { completing, setCompleting, setMessage, active, leave, setAppointment } = session;
  if (completing) return;
  if (!window.confirm('Tandai konsultasi ini selesai? Ruang video akan ditutup.')) return;
  setCompleting(true);
  try {
    const updated = await communityRequest<Appointment>(
      `/appointments/${appointmentId}/action`,
      communityJson('POST', { action: 'complete' }),
    );
    if (active) await leave();
    setAppointment((prev) => (prev ? { ...prev, status: updated.status } : prev));
    setMessage('Konsultasi ditandai selesai.');
  } catch (cause) {
    setMessage(cause instanceof Error ? cause.message : 'Gagal menandai konsultasi selesai.');
  } finally {
    setCompleting(false);
  }
}
