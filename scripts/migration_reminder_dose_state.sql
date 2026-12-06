-- Canonical daily dose state. Run after migration_patient_reminders.sql and
-- migration_telegram_reminders.sql. Service role is the only writer.
begin;

create table if not exists public.patient_dose_occurrences (
    id uuid primary key default gen_random_uuid(),
    patient_id uuid not null references auth.users(id) on delete cascade,
    reminder_id uuid not null references public.patient_reminders(id) on delete cascade,
    scheduled_date date not null,
    scheduled_time text not null check (scheduled_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
    status text not null default 'pending' check (status in ('pending', 'taken')),
    taken_at timestamptz,
    updated_at timestamptz not null default now(),
    unique (patient_id, reminder_id, scheduled_date, scheduled_time)
);

create table if not exists public.patient_dose_corrections (
    id uuid primary key default gen_random_uuid(),
    occurrence_id uuid not null references public.patient_dose_occurrences(id) on delete cascade,
    patient_id uuid not null references auth.users(id) on delete cascade,
    previous_status text not null,
    next_status text not null,
    source text not null check (source in ('web', 'flutter', 'telegram', 'sync')),
    changed_at timestamptz not null default now()
);

create index if not exists idx_patient_dose_occurrences_patient_date
    on public.patient_dose_occurrences (patient_id, scheduled_date desc);
create index if not exists idx_patient_dose_corrections_patient
    on public.patient_dose_corrections (patient_id, changed_at desc);

-- Preserve existing confirmed doses before the new dispatcher is enabled.
with normalized as (
    select l.patient_id, l.reminder_id, l.recorded_at,
           case when l.scheduled_time ~ '^\d{4}-\d{2}-\d{2}T'
                then substring(l.scheduled_time from 1 for 10)::date
                else (l.recorded_at at time zone 'Asia/Jakarta')::date end as dose_date,
           case when l.scheduled_time ~ '^\d{4}-\d{2}-\d{2}T'
                then substring(l.scheduled_time from 12 for 5)
                else substring(l.scheduled_time from 1 for 5) end as dose_time
    from public.patient_adherence_logs l
    join public.patient_reminders r on r.id = l.reminder_id
         and r.patient_id = l.patient_id and r.reminder_type = 'medication'
    where l.action = 'taken'
), earliest as (
    select distinct on (patient_id, reminder_id, dose_date, dose_time)
           patient_id, reminder_id, dose_date, dose_time, recorded_at
    from normalized
    where dose_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    order by patient_id, reminder_id, dose_date, dose_time, recorded_at
)
insert into public.patient_dose_occurrences
    (patient_id, reminder_id, scheduled_date, scheduled_time, status, taken_at)
select patient_id, reminder_id, dose_date, dose_time, 'taken', recorded_at from earliest
on conflict (patient_id, reminder_id, scheduled_date, scheduled_time) do nothing;

alter table public.patient_dose_occurrences enable row level security;
alter table public.patient_dose_corrections enable row level security;
drop policy if exists patient_dose_occurrences_owner_read on public.patient_dose_occurrences;
create policy patient_dose_occurrences_owner_read on public.patient_dose_occurrences
    for select to authenticated using (auth.uid() = patient_id);
drop policy if exists patient_dose_corrections_owner_read on public.patient_dose_corrections;
create policy patient_dose_corrections_owner_read on public.patient_dose_corrections
    for select to authenticated using (auth.uid() = patient_id);

-- Each reminder phase needs its own dispatch key. The old due phase is retained.
alter table public.patient_reminder_telegram_dispatches
    add column if not exists phase text not null default 'due';
alter table public.patient_reminder_telegram_dispatches
    drop constraint if exists patient_reminder_telegram_dispatches_reminder_id_scheduled_date_scheduled_time_key;
do $$
declare old_constraint record;
begin
    for old_constraint in
        select conname from pg_constraint
        where conrelid = 'public.patient_reminder_telegram_dispatches'::regclass
          and pg_get_constraintdef(oid) = 'UNIQUE (reminder_id, scheduled_date, scheduled_time)'
    loop
        execute format('alter table public.patient_reminder_telegram_dispatches drop constraint %I', old_constraint.conname);
    end loop;
end $$;
create unique index if not exists idx_telegram_dispatch_occurrence_phase
    on public.patient_reminder_telegram_dispatches (reminder_id, scheduled_date, scheduled_time, phase);
alter table public.patient_reminder_telegram_dispatches
    drop constraint if exists patient_reminder_telegram_dispatches_status_check;
alter table public.patient_reminder_telegram_dispatches
    add constraint patient_reminder_telegram_dispatches_status_check
    check (status in ('pending', 'sent', 'failed'));

create or replace function public.claim_telegram_reminder_dispatch(
    p_reminder_id uuid, p_patient_id uuid, p_scheduled_date date,
    p_scheduled_time text, p_phase text, p_chat_id bigint
) returns boolean language plpgsql security definer set search_path = public as $$
declare claimed_id uuid;
begin
    if auth.role() <> 'service_role' then raise exception 'service role required'; end if;
    insert into public.patient_reminder_telegram_dispatches
        (reminder_id, patient_id, scheduled_date, scheduled_time, phase, telegram_chat_id, status)
    values (p_reminder_id, p_patient_id, p_scheduled_date, p_scheduled_time, p_phase, p_chat_id, 'pending')
    on conflict (reminder_id, scheduled_date, scheduled_time, phase) do update
        set status = 'pending', sent_at = now(), error_detail = null
        where public.patient_reminder_telegram_dispatches.status = 'failed'
           or (public.patient_reminder_telegram_dispatches.status = 'pending'
               and public.patient_reminder_telegram_dispatches.sent_at < now() - interval '5 minutes')
    returning id into claimed_id;
    return claimed_id is not null;
end;
$$;
revoke all on function public.claim_telegram_reminder_dispatch(uuid, uuid, date, text, text, bigint) from public, anon, authenticated;
grant execute on function public.claim_telegram_reminder_dispatch(uuid, uuid, date, text, text, bigint) to service_role;

create or replace function public.set_patient_dose_state(
    p_patient_id uuid, p_reminder_id uuid, p_scheduled_date date,
    p_scheduled_time text, p_status text, p_source text,
    p_taken_at timestamptz default null, p_allow_correction boolean default false
) returns public.patient_dose_occurrences
language plpgsql security definer set search_path = public
as $$
declare
    result public.patient_dose_occurrences;
    old_status text;
begin
    if auth.role() <> 'service_role' then
        raise exception 'service role required';
    end if;
    if p_status not in ('pending', 'taken') or p_source not in ('web', 'flutter', 'telegram', 'sync')
       or p_scheduled_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
        raise exception 'invalid dose state';
    end if;
    if not exists (
        select 1 from public.patient_reminders r
        where r.id = p_reminder_id and r.patient_id = p_patient_id
          and r.reminder_type = 'medication'
          and r.scheduled_times ? p_scheduled_time
          and r.start_date <= p_scheduled_date
          and (r.end_date is null or r.end_date >= p_scheduled_date)
    ) then
        raise exception 'dose slot does not belong to patient';
    end if;

    insert into public.patient_dose_occurrences
        (patient_id, reminder_id, scheduled_date, scheduled_time, status, taken_at)
    values (p_patient_id, p_reminder_id, p_scheduled_date, p_scheduled_time,
            p_status, case when p_status = 'taken' then coalesce(p_taken_at, now()) else null end)
    on conflict (patient_id, reminder_id, scheduled_date, scheduled_time) do nothing;

    select * into result from public.patient_dose_occurrences
    where patient_id = p_patient_id and reminder_id = p_reminder_id
      and scheduled_date = p_scheduled_date and scheduled_time = p_scheduled_time
    for update;
    old_status := result.status;
    if old_status <> p_status and (p_status = 'taken' or p_allow_correction)
       and not (p_source = 'sync' and exists (
           select 1 from public.patient_dose_corrections c
           where c.occurrence_id = result.id and c.next_status = 'pending'
             and c.changed_at >= coalesce(p_taken_at, '-infinity'::timestamptz)
       )) then
        update public.patient_dose_occurrences
        set status = p_status,
            taken_at = case when p_status = 'taken' then coalesce(p_taken_at, now()) else null end,
            updated_at = now()
        where id = result.id returning * into result;
        insert into public.patient_dose_corrections
            (occurrence_id, patient_id, previous_status, next_status, source)
        values (result.id, p_patient_id, old_status, p_status, p_source);
    end if;
    return result;
end;
$$;
revoke all on function public.set_patient_dose_state(uuid, uuid, date, text, text, text, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.set_patient_dose_state(uuid, uuid, date, text, text, text, timestamptz, boolean) to service_role;

commit;
