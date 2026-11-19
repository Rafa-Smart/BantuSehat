-- Apply after setup_supabase_db.sql. Safe to rerun. No medical history is invented.
begin;

create or replace function public.create_patient_profile()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, '') on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.create_patient_profile() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_patient_profile on auth.users;
create trigger on_auth_user_created_patient_profile
  after insert on auth.users for each row execute procedure public.create_patient_profile();

-- Existing accounts also need a profile to satisfy medical-record foreign keys.
insert into public.profiles (id, full_name)
select id, '' from auth.users on conflict (id) do nothing;

-- Restrictive policies supplement existing owner policies, including direct REST access.
-- A patient must never attach their record to another patient's consultation.
do $$
declare table_name text;
begin
  foreach table_name in array array['lab_records', 'skin_records', 'wound_records', 'soap_records']
  loop
    execute format('drop policy if exists patient_consultation_owner on public.%I', table_name);
    execute format(
      'create policy patient_consultation_owner on public.%I as restrictive
       for all to authenticated using (auth.uid() = user_id)
       with check (auth.uid() = user_id and (consultation_id is null or exists (
         select 1 from public.consultations c
         where c.id = consultation_id and c.user_id = auth.uid()
       )))', table_name);
  end loop;
end;
$$;
commit;
