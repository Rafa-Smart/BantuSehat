-- Menambah bucket pembatas untuk endpoint tulis pasien yang sebelumnya tanpa batas.
-- Aditif: bucket lama tetap berlaku. Terapkan sebelum backend yang memakai bucket baru di-deploy,
-- karena bucket yang belum ada di database akan menjawab 503 (gagal tertutup).
begin;

do $$
declare
  c record;
begin
  for c in
    select conname
      from pg_constraint
     where conrelid = 'private.patient_api_rate_limits'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) like '%bucket%'
  loop
    execute format('alter table private.patient_api_rate_limits drop constraint %I', c.conname);
  end loop;
end $$;

alter table private.patient_api_rate_limits
  add constraint patient_api_rate_limits_bucket_check check (bucket in (
    'triage_evaluate', 'clinical_chat', 'lab_scan', 'lab_upload',
    'skin_scan', 'wound_scan', 'radar_nearby', 'radar_geocode',
    'soap_preview', 'soap_export', 'pharmacy_search', 'handshake_create',
    'reminder_sync', 'telegram_phone', 'telegram_link', 'telegram_test',
    'sos_config', 'sos_validate_phone', 'sos_trigger',
    'dose_confirm', 'dose_correct', 'web_push_subscribe', 'web_push_test',
    'skin_history', 'wound_history', 'soap_evidence_preview', 'soap_save_ai',
    'measurement_write', 'profile_write', 'screening_write', 'consent_write'
  ));

create or replace function public.consume_patient_api_rate_limit(
  p_user_id uuid,
  p_bucket text,
  p_per_minute integer,
  p_per_hour integer
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  now_epoch bigint := floor(extract(epoch from pg_catalog.clock_timestamp()))::bigint;
  current_window bigint;
  window_length integer;
  request_limit integer;
  request_total integer;
  retry_after integer := 0;
begin
  if p_user_id is null
     or p_bucket is null
     or p_bucket not in (
       'triage_evaluate', 'clinical_chat', 'lab_scan', 'lab_upload',
       'skin_scan', 'wound_scan', 'radar_nearby', 'radar_geocode',
       'soap_preview', 'soap_export', 'pharmacy_search', 'handshake_create',
       'reminder_sync', 'telegram_phone', 'telegram_link', 'telegram_test',
       'sos_config', 'sos_validate_phone', 'sos_trigger',
       'dose_confirm', 'dose_correct', 'web_push_subscribe', 'web_push_test',
       'skin_history', 'wound_history', 'soap_evidence_preview', 'soap_save_ai',
       'measurement_write', 'profile_write', 'screening_write', 'consent_write'
     )
     or p_per_minute < 1
     or p_per_hour < 1 then
    raise exception 'Invalid API rate limit policy' using errcode = '22023';
  end if;

  -- Serialize this user's counter update to avoid races at window boundaries.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text || ':' || p_bucket, 0)
  );

  delete from private.patient_api_rate_limits
   where user_id = p_user_id
     and bucket = p_bucket
     and window_start < now_epoch - 86400;

  for window_length, request_limit in
    select * from (values (60, p_per_minute), (3600, p_per_hour))
      as policy(window_seconds, max_requests)
  loop
    current_window := (now_epoch / window_length) * window_length;
    insert into private.patient_api_rate_limits as counters
      (user_id, bucket, window_seconds, window_start, request_count)
    values
      (p_user_id, p_bucket, window_length, current_window, 1)
    on conflict (user_id, bucket, window_seconds, window_start)
    do update set request_count = counters.request_count + 1
    returning request_count into request_total;

    if request_total > request_limit then
      retry_after := greatest(
        retry_after,
        (current_window + window_length - now_epoch)::integer
      );
    end if;
  end loop;

  return retry_after;
end;
$$;

revoke all on function public.consume_patient_api_rate_limit(uuid, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_patient_api_rate_limit(uuid, text, integer, integer)
  to service_role;

commit;
