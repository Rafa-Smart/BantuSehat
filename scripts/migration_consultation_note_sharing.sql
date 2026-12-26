-- Catatan dokter bisa dibagikan ke pasien; pasien bisa menyimpannya. Aditif dan aman diulang:
-- catatan lama tidak dibagikan otomatis (default false), jadi tidak ada data yang terbuka mendadak.
alter table public.consultation_appointments
  add column if not exists doctor_note_shared boolean not null default false,
  add column if not exists doctor_note_shared_at timestamptz,
  add column if not exists patient_note_saved_at timestamptz;
