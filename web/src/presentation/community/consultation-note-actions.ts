import { communityJson, communityRequest, type Appointment } from '@/composition/community';

/** Dokter menyimpan catatan klinis; `share` menentukan apakah pasien boleh membacanya. */
export function saveConsultationNote(appointmentId: string, note: string, share: boolean) {
  return communityRequest<Appointment>(
    `/appointments/${appointmentId}/note`,
    communityJson('PATCH', { doctor_note: note, share_with_patient: share }),
  );
}

/** Pasien menyimpan (atau melepas) hasil konsultasi yang dibagikan dokter. */
export function setConsultationNoteSaved(appointmentId: string, saved: boolean) {
  return communityRequest<Appointment>(
    `/appointments/${appointmentId}/note-saved`,
    communityJson('PATCH', { saved }),
  );
}
