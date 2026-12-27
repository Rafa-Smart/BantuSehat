-- Data pengajuan dokter: jenis profesi dan nama lengkap sesuai dokumen STR/SIP.
-- Jalankan sekali di Supabase SQL Editor SEBELUM backend baru dideploy. Aman diulang.
alter table public.community_members
  add column if not exists profession_type text not null default 'tenaga_medis'
    check (profession_type in ('tenaga_medis', 'tenaga_kesehatan')),
  add column if not exists legal_name text not null default ''
    check (char_length(legal_name) <= 120);
