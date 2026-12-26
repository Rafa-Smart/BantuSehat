alter table public.consultation_appointments
  drop column if exists patient_note_saved_at,
  drop column if exists doctor_note_shared_at,
  drop column if exists doctor_note_shared;
