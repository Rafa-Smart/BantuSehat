-- Run after migration_community_consultation.sql.
begin;
create table if not exists public.consultation_notification_dispatches (
    id uuid primary key default gen_random_uuid(),
    appointment_id uuid not null references public.consultation_appointments(id) on delete cascade,
    recipient_id uuid not null references auth.users(id) on delete cascade,
    channel text not null check (channel in ('telegram', 'web')),
    destination_key text not null,
    phase text not null check (phase in ('day_before', 'hour_before')),
    status text not null check (status in ('pending', 'sent', 'failed')),
    updated_at timestamptz not null default now(),
    unique (appointment_id, recipient_id, channel, destination_key, phase)
);
alter table public.consultation_notification_dispatches enable row level security;

create or replace function public.claim_consultation_notification(
    p_appointment_id uuid, p_recipient_id uuid, p_channel text,
    p_destination_key text, p_phase text
) returns boolean language plpgsql security definer set search_path = public as $$
declare claimed_id uuid;
begin
    if auth.role() <> 'service_role' then raise exception 'service role required'; end if;
    if not exists (select 1 from public.consultation_appointments a
                   where a.id = p_appointment_id and a.status = 'confirmed'
                     and p_recipient_id in (a.patient_id, a.doctor_id)) then
        return false;
    end if;
    insert into public.consultation_notification_dispatches
        (appointment_id, recipient_id, channel, destination_key, phase, status)
    values (p_appointment_id, p_recipient_id, p_channel, p_destination_key, p_phase, 'pending')
    on conflict (appointment_id, recipient_id, channel, destination_key, phase) do update
        set status = 'pending', updated_at = now()
        where public.consultation_notification_dispatches.status = 'failed'
           or (public.consultation_notification_dispatches.status = 'pending'
               and public.consultation_notification_dispatches.updated_at < now() - interval '5 minutes')
    returning id into claimed_id;
    return claimed_id is not null;
end;
$$;
revoke all on function public.claim_consultation_notification(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.claim_consultation_notification(uuid, uuid, text, text, text) to service_role;
commit;
