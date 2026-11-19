-- Shared, atomic per-patient quotas for expensive and externally backed APIs.
-- Apply before deploying a backend that imports rate_limiting.py.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.patient_api_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null check (bucket in (
    'triage_evaluate', 'clinical_chat', 'lab_scan', 'lab_upload',
    'skin_scan', 'wound_scan', 'radar_nearby', 'radar_geocode',
    'soap_preview', 'soap_export', 'pharmacy_search'
  )),
  window_seconds integer not null check (window_seconds in (60, 3600)),
  window_start bigint not null,
  request_count integer not null check (request_count > 0),
  primary key (user_id, bucket, window_seconds, window_start)
);

revoke all on table private.patient_api_rate_limits from public, anon, authenticated;
alter table private.patient_api_rate_limits enable row level security;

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
       'soap_preview', 'soap_export', 'pharmacy_search'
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
