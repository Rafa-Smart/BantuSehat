-- Grup SOAP: kumpulan rekam SOAP milik pasien (mis. "Luka jatuh").
-- Nama grup dan judul per rekam disimpan terenkripsi (ciphertext), tidak di payload rekam,
-- sehingga integrity_hash_sha256 rekam tidak berubah saat diganti nama.
-- Satu rekam hanya boleh berada di satu grup (primary key record_id).
-- Jalankan manual di Supabase setelah ditinjau.
begin;

create table if not exists public.soap_groups (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  name_ciphertext text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists soap_groups_patient on public.soap_groups(patient_id, created_at);

create table if not exists public.soap_group_members (
  record_id uuid primary key references public.soap_records(id) on delete cascade,
  group_id uuid not null references public.soap_groups(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete cascade,
  title_ciphertext text,
  added_at timestamptz not null default now()
);
create index if not exists soap_group_members_group on public.soap_group_members(group_id);
create index if not exists soap_group_members_patient on public.soap_group_members(patient_id);

alter table public.soap_groups enable row level security;
alter table public.soap_group_members enable row level security;

commit;
