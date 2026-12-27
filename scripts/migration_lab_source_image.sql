-- Foto sumber lembar lab (path objek privat di bucket medical-scans), agar tampil di catatan SOAP.
-- Aditif dan aman diulang: kolom boleh kosong; data lama tidak berubah.
alter table public.lab_records add column if not exists source_image_path text;
