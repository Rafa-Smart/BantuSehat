-- Persistent SOAP sharing and immutable doctor snapshots. Apply with service-role API access.
create table if not exists public.soap_shares (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.soap_records(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete cascade,
  token_hash varchar(64) not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index if not exists soap_shares_one_active_record
  on public.soap_shares(record_id) where revoked_at is null;
create index if not exists soap_shares_patient on public.soap_shares(patient_id);

create table if not exists public.doctor_soap_copies (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.profiles(id) on delete cascade,
  source_record_id uuid not null,
  snapshot jsonb not null,
  saved_at timestamptz not null default now(),
  unique (doctor_id, source_record_id)
);
create index if not exists doctor_soap_copies_doctor on public.doctor_soap_copies(doctor_id, saved_at desc);

alter table public.soap_shares enable row level security;
alter table public.doctor_soap_copies enable row level security;

create table if not exists public.soap_session_shares (
  appointment_id uuid not null references public.consultation_appointments(id) on delete cascade,
  record_id uuid not null references public.soap_records(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete cascade,
  doctor_id uuid not null references public.profiles(id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (appointment_id, record_id)
);
alter table public.soap_session_shares enable row level security;
