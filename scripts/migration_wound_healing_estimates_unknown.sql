-- A single photograph cannot establish healing phase or an individual recovery
-- timeline. Prior model-generated values were unvalidated estimates; preserve
-- wound classifications and first-aid records while clearing these claims.
alter table public.wound_records
  alter column healing_phase drop not null,
  alter column estimated_healing_min_days drop not null,
  alter column estimated_healing_max_days drop not null;

update public.wound_records
set healing_phase = null,
    estimated_healing_min_days = null,
    estimated_healing_max_days = null;
