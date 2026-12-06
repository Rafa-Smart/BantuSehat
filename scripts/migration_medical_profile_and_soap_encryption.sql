-- Migration: Medical Profile Onboarding, Granular QR Share Options, Doctor Copy Patient Link, & App-Level Encryption Columns
begin;

-- 1. Extend public.profiles for encrypted medical profile + onboarding state
alter table public.profiles
  add column if not exists encrypted_medical_profile text,
  add column if not exists medical_profile_updated_at timestamptz,
  add column if not exists medical_profile_prompted_at timestamptz;

-- 2. Extend public.soap_shares with explicit 4-checkbox sharing preferences (default all false)
alter table public.soap_shares
  add column if not exists share_options jsonb not null default '{"include_address":false,"include_phone":false,"include_emergency_contact":false,"include_nik":false}'::jsonb;

-- 3. Link public.doctor_soap_copies to patient_id for account-deletion cleanup
alter table public.doctor_soap_copies
  add column if not exists patient_id uuid references auth.users(id) on delete cascade;

update public.doctor_soap_copies dsc
set patient_id = sr.user_id
from public.soap_records sr
where dsc.patient_id is null
  and dsc.source_record_id = sr.id;

create index if not exists doctor_soap_copies_patient_idx
  on public.doctor_soap_copies(patient_id);

commit;
