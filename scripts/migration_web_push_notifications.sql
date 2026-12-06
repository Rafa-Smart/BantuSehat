-- Run after migration_reminder_dose_state.sql.
begin;

alter table public.profiles
    add column if not exists web_notifications_enabled boolean not null default false,
    add column if not exists native_notifications_enabled boolean not null default true;

create table if not exists public.patient_web_push_subscriptions (
    id uuid primary key default gen_random_uuid(),
    patient_id uuid not null references auth.users(id) on delete cascade,
    endpoint text not null unique,
    p256dh text not null,
    auth_secret text not null,
    created_at timestamptz not null default now()
);
create index if not exists idx_patient_web_push_patient
    on public.patient_web_push_subscriptions (patient_id);
alter table public.patient_web_push_subscriptions enable row level security;
drop policy if exists patient_web_push_owner on public.patient_web_push_subscriptions;
create policy patient_web_push_owner on public.patient_web_push_subscriptions
    for select to authenticated using (auth.uid() = patient_id);

create table if not exists public.patient_web_push_dispatches (
    id uuid primary key default gen_random_uuid(),
    subscription_id uuid not null references public.patient_web_push_subscriptions(id) on delete cascade,
    reminder_id uuid not null references public.patient_reminders(id) on delete cascade,
    scheduled_date date not null,
    scheduled_time text not null,
    phase text not null,
    status text not null check (status in ('pending', 'sent', 'failed')),
    updated_at timestamptz not null default now(),
    unique (subscription_id, reminder_id, scheduled_date, scheduled_time, phase)
);
alter table public.patient_web_push_dispatches enable row level security;

create or replace function public.claim_web_push_dispatch(
    p_subscription_id uuid, p_reminder_id uuid,
    p_scheduled_date date, p_scheduled_time text, p_phase text
) returns boolean language plpgsql security definer set search_path = public as $$
declare claimed_id uuid;
begin
    if auth.role() <> 'service_role' then raise exception 'service role required'; end if;
    insert into public.patient_web_push_dispatches
        (subscription_id, reminder_id, scheduled_date, scheduled_time, phase, status)
    values (p_subscription_id, p_reminder_id, p_scheduled_date, p_scheduled_time, p_phase, 'pending')
    on conflict (subscription_id, reminder_id, scheduled_date, scheduled_time, phase) do update
        set status = 'pending', updated_at = now()
        where public.patient_web_push_dispatches.status = 'failed'
           or (public.patient_web_push_dispatches.status = 'pending'
               and public.patient_web_push_dispatches.updated_at < now() - interval '5 minutes')
    returning id into claimed_id;
    return claimed_id is not null;
end;
$$;
revoke all on function public.claim_web_push_dispatch(uuid, uuid, date, text, text) from public, anon, authenticated;
grant execute on function public.claim_web_push_dispatch(uuid, uuid, date, text, text) to service_role;

commit;
