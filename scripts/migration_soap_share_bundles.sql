-- Tautan berbagi untuk beberapa catatan SOAP sekaligus (dipilih pasien per hari).
-- Tidak mengubah soap_shares: tautan satu catatan tetap berjalan seperti semula.
-- Jalankan manual di Supabase setelah ditinjau.
begin;

create table if not exists public.soap_share_bundles (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  token_hash varchar(64) not null unique,
  record_ids uuid[] not null check (array_length(record_ids, 1) between 1 and 50),
  share_options jsonb not null default '{"include_address":false,"include_phone":false,"include_emergency_contact":false,"include_nik":false}'::jsonb,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists soap_share_bundles_patient on public.soap_share_bundles(patient_id);

alter table public.soap_share_bundles enable row level security;

commit;
