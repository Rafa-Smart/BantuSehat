-- Add a restrictive owner boundary to core patient tables on existing projects.
-- This is safe to re-run and supplements (does not replace) permissive owner
-- policies. Apply after migration_patient_auth.sql.
begin;

alter table public.profiles enable row level security;
alter table public.consultations enable row level security;
alter table public.consultation_messages enable row level security;
alter table public.lab_records enable row level security;
alter table public.skin_records enable row level security;
alter table public.wound_records enable row level security;
alter table public.soap_records enable row level security;

drop policy if exists patient_profile_row_owner on public.profiles;
create policy patient_profile_row_owner on public.profiles as restrictive
  for all to anon, authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists patient_consultation_row_owner on public.consultations;
create policy patient_consultation_row_owner on public.consultations as restrictive
  for all to anon, authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists patient_message_row_owner on public.consultation_messages;
create policy patient_message_row_owner on public.consultation_messages as restrictive
  for all to anon, authenticated
  using (exists (
    select 1 from public.consultations c
    where c.id = consultation_messages.consultation_id
      and c.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.consultations c
    where c.id = consultation_messages.consultation_id
      and c.user_id = auth.uid()
  ));

commit;
