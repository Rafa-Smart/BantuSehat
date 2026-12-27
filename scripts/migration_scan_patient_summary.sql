-- Penjelasan awam hasil scan (jawaban AI) disimpan bersama rekamannya, agar catatan SOAP memuat
-- penjelasan yang sama persis dengan halaman pindai tanpa memanggil AI lagi saat menyimpan.
-- Aditif dan aman diulang: kolom boleh kosong; data lama tidak berubah.
alter table public.lab_records add column if not exists patient_summary jsonb;
alter table public.skin_records add column if not exists patient_summary jsonb;
alter table public.wound_records add column if not exists patient_summary jsonb;
