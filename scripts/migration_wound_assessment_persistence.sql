-- Preserve WoundScan assessment metadata so patient history and SOAP/RME use
-- the same result shown immediately after analysis. Existing records stay
-- unknown (NULL); no historical assessment is inferred from a photo.
alter table public.wound_records
  add column if not exists tetanus_risk boolean,
  add column if not exists emergency_level text,
  add column if not exists clinical_summary text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.wound_records'::regclass
      and conname = 'wound_records_emergency_level_check'
  ) then
    alter table public.wound_records
      add constraint wound_records_emergency_level_check
      check (emergency_level is null or emergency_level in ('green', 'yellow', 'red'));
  end if;
end;
$$;
