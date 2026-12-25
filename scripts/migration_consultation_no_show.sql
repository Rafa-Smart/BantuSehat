-- Pasien yang tidak masuk ruang video dalam 5 menit setelah jam mulai ditandai no_show,
-- sehingga jadwal tertutup otomatis. Aditif: kolom baru boleh kosong, baris lama tidak berubah.
alter table public.consultation_appointments
  add column if not exists patient_joined_at timestamptz;

alter table public.consultation_appointments
  drop constraint if exists consultation_appointments_status_check;

alter table public.consultation_appointments
  add constraint consultation_appointments_status_check
  check (status in ('requested', 'confirmed', 'declined', 'cancelled', 'completed', 'no_show'));
