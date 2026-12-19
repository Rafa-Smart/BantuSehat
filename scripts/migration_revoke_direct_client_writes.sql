-- Close direct PostgREST/Storage write paths for browser and mobile clients.
--
-- Web and Flutter only call Supabase Auth (/auth/v1); every data write goes
-- through the FastAPI backend, which uses service_role and bypasses RLS and
-- table grants. Revoking client write privileges therefore does not affect
-- the app, but it stops a signed-in user (or anyone holding the publishable
-- key) from bypassing backend consent checks, quotas, encryption, and
-- provenance validation.
--
-- Safe to re-run. Apply last (after every other migration) because earlier
-- scripts create the storage policies dropped below.
--
-- Rollback for one table:
--   grant insert, update, delete on public.<table> to authenticated;
begin;

-- 1. Public facility directory: enable RLS and expose only verified rows.
alter table public.healthcare_facilities enable row level security;

drop policy if exists "Public read verified healthcare facilities"
  on public.healthcare_facilities;
create policy "Public read verified healthcare facilities"
  on public.healthcare_facilities
  for select to anon, authenticated
  using (
    is_verified = true
    and source_url ~* '^https://([A-Za-z0-9-]+\.)*kemkes\.go\.id/[^?#]+'
    and verified_at >= now() - interval '180 days'
  );

revoke insert, update, delete, truncate
  on public.healthcare_facilities from anon, authenticated;

-- 2. Patient-owned tables: reads stay governed by the owner policies; writes
--    are reserved for the backend.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles',
    'consultations',
    'consultation_messages',
    'lab_records',
    'skin_records',
    'wound_records',
    'soap_records',
    'patient_measurement_records',
    'patient_screening_records',
    'patient_reminders',
    'patient_adherence_logs',
    'patient_doctor_handshakes'
  ]
  loop
    if to_regclass(format('public.%I', table_name)) is not null then
      execute format(
        'revoke insert, update, delete, truncate on public.%I from anon, authenticated',
        table_name
      );
    end if;
  end loop;
end;
$$;

-- 3. Medical scan uploads go through the backend, which validates and
--    sanitizes images. Owner-scoped reads remain available.
drop policy if exists "Authenticated users can upload medical scans"
  on storage.objects;
drop policy if exists "Restrict medical scan uploads to owner"
  on storage.objects;

commit;
