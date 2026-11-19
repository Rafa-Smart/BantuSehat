-- Persist only the patient-reported symptom fields collected by triage.
-- Existing sessions stay unknown; no values are inferred for historical rows.
alter table public.consultations
  add column if not exists duration_days integer,
  add column if not exists pain_scale integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'consultations_duration_days_range_check'
      and conrelid = 'public.consultations'::regclass
  ) then
    alter table public.consultations
      add constraint consultations_duration_days_range_check
      check (duration_days is null or duration_days between 0 and 365);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'consultations_pain_scale_range_check'
      and conrelid = 'public.consultations'::regclass
  ) then
    alter table public.consultations
      add constraint consultations_pain_scale_range_check
      check (pain_scale is null or pain_scale between 0 and 10);
  end if;
end;
$$;
