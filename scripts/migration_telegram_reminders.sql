-- Migration: Telegram Reminder Notifications & Phone Number Profile Columns
-- Adds phone_number, timezone, and Telegram Login Widget linkage columns to public.profiles,
-- plus an idempotent dispatch log table for scheduled medication/wound-care Telegram reminders.
-- Safe to rerun. Compatible with PostgreSQL 15+ / Supabase.

begin;

alter table public.profiles
    add column if not exists phone_number text,
    add column if not exists timezone text not null default 'Asia/Jakarta',
    add column if not exists telegram_chat_id bigint,
    add column if not exists telegram_username text,
    add column if not exists telegram_first_name text,
    add column if not exists telegram_notifications_enabled boolean not null default false,
    add column if not exists telegram_linked_at timestamptz;

create unique index if not exists idx_profiles_telegram_chat_id
    on public.profiles (telegram_chat_id)
    where telegram_chat_id is not null;

create table if not exists public.patient_reminder_telegram_dispatches (
    id uuid primary key default gen_random_uuid(),
    reminder_id uuid not null references public.patient_reminders(id) on delete cascade,
    patient_id uuid not null references auth.users(id) on delete cascade,
    scheduled_date date not null,
    scheduled_time text not null,
    telegram_chat_id bigint not null,
    telegram_message_id bigint,
    status text not null check (status in ('sent', 'failed')),
    error_detail text,
    sent_at timestamptz not null default timezone('utc'::text, now()),
    unique (reminder_id, scheduled_date, scheduled_time)
);

create index if not exists idx_telegram_dispatches_patient_date
    on public.patient_reminder_telegram_dispatches (patient_id, scheduled_date desc);

alter table public.patient_reminder_telegram_dispatches enable row level security;

drop policy if exists patient_reminder_telegram_dispatches_owner_read
    on public.patient_reminder_telegram_dispatches;
create policy patient_reminder_telegram_dispatches_owner_read
    on public.patient_reminder_telegram_dispatches
    for select to authenticated
    using (auth.uid() = patient_id);

commit;
