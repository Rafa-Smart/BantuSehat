-- Historical GREEN/YELLOW labels were produced before the current conservative
-- triage contract and have no stored evidence that can validate the acuity.
-- Preserve the consultation but remove the unsupported assessment claim.
begin;

alter table public.consultations
  alter column urgency set default 'unknown';

update public.consultations
set urgency = 'unknown',
    soap_note = case
      when pg_catalog.jsonb_typeof(soap_note) = 'object' then
        pg_catalog.jsonb_set(
          soap_note,
          '{assessment}',
          pg_catalog.to_jsonb(
            'Triase belum dinilai; label lama tidak memiliki bukti yang cukup untuk memastikan tingkat urgensi.'::text
          ),
          true
        )
      else soap_note
    end
where urgency in ('green', 'yellow');

commit;
