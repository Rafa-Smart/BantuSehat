-- Migration: Patient Reminders and Adherence Logs
-- Adds tables and RLS policies for medication and wound care reminders.
-- Compatible with PostgreSQL 15+ / Supabase.
begin;

create table if not exists public.patient_reminders (
    id uuid primary key default gen_random_uuid(),
    patient_id uuid not null references auth.users(id) on delete cascade,
    title text not null,
    reminder_type text not null check (reminder_type in ('medication', 'wound_care')),
    dosage_instructions text,
    scheduled_times jsonb not null default '[]'::jsonb,
    start_date date not null default current_date,
    end_date date,
    is_active boolean not null default true,
    source text not null default 'manual',
    created_at timestamptz not null default timezone('utc'::text, now()),
    updated_at timestamptz not null default timezone('utc'::text, now())
);

create table if not exists public.patient_adherence_logs (
    id uuid primary key default gen_random_uuid(),
    reminder_id uuid not null references public.patient_reminders(id) on delete cascade,
    patient_id uuid not null references auth.users(id) on delete cascade,
    scheduled_time text not null,
    recorded_at timestamptz not null default timezone('utc'::text, now()),
    action text not null check (action in ('taken', 'snoozed', 'skipped')),
    created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_patient_reminders_patient_active on public.patient_reminders (patient_id, is_active);
create index if not exists idx_patient_adherence_reminder on public.patient_adherence_logs (reminder_id, recorded_at);

alter table public.patient_reminders enable row level security;
alter table public.patient_adherence_logs enable row level security;

drop policy if exists patient_reminders_owner on public.patient_reminders;
create policy patient_reminders_owner on public.patient_reminders
    for all to authenticated
    using (auth.uid() = patient_id)
    with check (auth.uid() = patient_id);

drop policy if exists patient_adherence_logs_owner on public.patient_adherence_logs;
create policy patient_adherence_logs_owner on public.patient_adherence_logs
    for all to authenticated
    using (auth.uid() = patient_id)
    with check (auth.uid() = patient_id);

commit;
