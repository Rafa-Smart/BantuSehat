-- Kembalikan: janji no_show dijadikan cancelled lebih dulu agar batas status lama terpenuhi.
update public.consultation_appointments set status = 'cancelled' where status = 'no_show';
alter table public.consultation_appointments drop constraint if exists consultation_appointments_status_check;
alter table public.consultation_appointments
  add constraint consultation_appointments_status_check
  check (status in ('requested', 'confirmed', 'declined', 'cancelled', 'completed'));
alter table public.consultation_appointments drop column if exists patient_joined_at;
