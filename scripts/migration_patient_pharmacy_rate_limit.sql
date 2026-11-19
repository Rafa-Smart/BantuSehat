-- Add the patient-scoped medicine search quota to existing installations.
-- The base rate-limit migration also contains this bucket for fresh projects.
begin;

alter table private.patient_api_rate_limits
  drop constraint if exists patient_api_rate_limits_bucket_check;
alter table private.patient_api_rate_limits
  add constraint patient_api_rate_limits_bucket_check check (bucket in (
    'triage_evaluate', 'clinical_chat', 'lab_scan', 'lab_upload',
    'skin_scan', 'wound_scan', 'radar_nearby', 'radar_geocode',
    'soap_preview', 'soap_export', 'pharmacy_search'
  ));

do $migration$
declare
  function_definition text;
begin
  select pg_catalog.pg_get_functiondef(
    pg_catalog.to_regprocedure(
      'public.consume_patient_api_rate_limit(uuid, text, integer, integer)'
    )
  ) into function_definition;

  if function_definition is null then
    raise exception 'Patient API rate-limit RPC is missing; apply its base migration first';
  end if;

  if pg_catalog.strpos(function_definition, 'pharmacy_search') = 0 then
    function_definition := pg_catalog.replace(
      function_definition,
      '''soap_export''',
      '''soap_export'', ''pharmacy_search'''
    );
    if pg_catalog.strpos(function_definition, 'pharmacy_search') = 0 then
      raise exception 'Could not extend patient API rate-limit RPC';
    end if;
    execute function_definition;
  end if;
end;
$migration$;

commit;
