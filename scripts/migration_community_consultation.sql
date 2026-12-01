-- BantuSehat community and consultation foundation.
-- Run in Supabase SQL Editor after existing auth/profile migrations.
create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create table if not exists public.community_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 80),
  bio text not null default '' check (char_length(bio) <= 500),
  role text not null default 'patient' check (role in ('patient', 'doctor_applicant', 'doctor', 'admin')),
  doctor_status text not null default 'none' check (doctor_status in ('none', 'pending', 'approved', 'rejected', 'suspended')),
  specialty text not null default '' check (char_length(specialty) <= 100),
  license_reference text not null default '' check (char_length(license_reference) <= 160),
  proof_path text,
  verification_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doctor_role_consistent check (
    (role = 'doctor' and doctor_status = 'approved') or
    (role = 'doctor_applicant' and doctor_status in ('pending', 'rejected', 'suspended')) or
    (role in ('patient', 'admin') and doctor_status = 'none')
  )
);

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.community_members(user_id) on delete cascade,
  caption text not null check (char_length(caption) between 1 and 3000),
  anonymous boolean not null default false,
  image_path text,
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists community_posts_feed_idx on public.community_posts(created_at desc) where hidden_at is null;

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references public.community_members(user_id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  hidden_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists community_comments_post_idx on public.community_comments(post_id, created_at);

create table if not exists public.community_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.community_members(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.community_follows (
  follower_id uuid not null references public.community_members(user_id) on delete cascade,
  followed_id uuid not null references public.community_members(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.community_members(user_id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  reason text not null check (char_length(reason) between 5 and 500),
  status text not null default 'open' check (status in ('open', 'dismissed', 'hidden')),
  reviewed_by uuid references public.community_members(user_id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (reporter_id, post_id)
);

create table if not exists public.doctor_slots (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.community_members(user_id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_open boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_at = starts_at + interval '20 minutes'),
  unique (doctor_id, starts_at)
);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'doctor_slots_no_overlap') then
    alter table public.doctor_slots add constraint doctor_slots_no_overlap
      exclude using gist (doctor_id with =, tstzrange(starts_at, ends_at, '[)') with &&)
      where (is_open);
  end if;
end $$;

create table if not exists public.consultation_appointments (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.doctor_slots(id),
  patient_id uuid not null references public.community_members(user_id),
  doctor_id uuid not null references public.community_members(user_id),
  status text not null default 'requested' check (status in ('requested', 'confirmed', 'declined', 'cancelled', 'completed')),
  note text not null default '' check (char_length(note) <= 500),
  doctor_note text not null default '' check (char_length(doctor_note) <= 5000),
  daily_room_name text,
  daily_room_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists consultation_active_slot_idx
  on public.consultation_appointments(slot_id)
  where status in ('requested', 'confirmed');
create index if not exists consultation_patient_idx on public.consultation_appointments(patient_id, created_at desc);
create index if not exists consultation_doctor_idx on public.consultation_appointments(doctor_id, created_at desc);

-- One transaction reserves a slot and the monthly free-tier buffer. The lock
-- serializes bookings for the same UTC month across all backend instances.
create or replace function public.book_community_consultation(
  p_patient uuid, p_slot uuid, p_note text default ''
) returns public.consultation_appointments
language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_slot public.doctor_slots;
  v_month_start timestamptz;
  v_booking public.consultation_appointments;
begin
  select * into v_slot from public.doctor_slots where id = p_slot and is_open for update;
  if not found or v_slot.starts_at <= now() then
    raise exception 'Jadwal tidak tersedia' using errcode = 'P0001';
  end if;
  if v_slot.doctor_id = p_patient or not exists (
    select 1 from public.community_members
    where user_id = v_slot.doctor_id and role = 'doctor' and doctor_status = 'approved'
  ) then
    raise exception 'Dokter tidak tersedia' using errcode = 'P0001';
  end if;
  v_month_start := date_trunc('month', v_slot.starts_at at time zone 'UTC') at time zone 'UTC';
  perform pg_advisory_xact_lock(hashtextextended('community-quota-' || v_month_start::text, 0));
  if (select count(*) from public.consultation_appointments a
      join public.doctor_slots s on s.id = a.slot_id
      where s.starts_at >= v_month_start and s.starts_at < v_month_start + interval '1 month'
        and a.status in ('requested', 'confirmed')) >= 220 then
    raise exception 'Kuota konsultasi bulan ini sudah penuh' using errcode = 'P0001';
  end if;
  insert into public.consultation_appointments (slot_id, patient_id, doctor_id, note)
  values (p_slot, p_patient, v_slot.doctor_id, p_note)
  returning * into v_booking;
  return v_booking;
end;
$$;
revoke all on function public.book_community_consultation(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.book_community_consultation(uuid, uuid, text) to service_role;

create or replace function public.close_community_doctor_slot(p_doctor uuid, p_slot uuid)
returns boolean language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_slot public.doctor_slots;
begin
  select * into v_slot from public.doctor_slots
    where id = p_slot and doctor_id = p_doctor and is_open for update;
  if not found then
    return false;
  end if;
  if exists (select 1 from public.consultation_appointments
             where slot_id = p_slot and status in ('requested', 'confirmed')) then
    raise exception 'Jadwal sudah dipesan' using errcode = 'P0001';
  end if;
  update public.doctor_slots set is_open = false where id = p_slot;
  return true;
end;
$$;
revoke all on function public.close_community_doctor_slot(uuid, uuid) from public, anon, authenticated;
grant execute on function public.close_community_doctor_slot(uuid, uuid) to service_role;

create schema if not exists private;
create table if not exists private.community_action_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('post', 'comment', 'report', 'like', 'book', 'slot')),
  hour_start bigint not null,
  request_count integer not null check (request_count > 0),
  primary key (user_id, action, hour_start)
);
revoke all on private.community_action_limits from public, anon, authenticated;
alter table private.community_action_limits enable row level security;

create or replace function public.consume_community_action_limit(
  p_user_id uuid, p_action text, p_hour_limit integer
) returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  v_now bigint := floor(extract(epoch from pg_catalog.clock_timestamp()))::bigint;
  v_hour bigint;
  v_total integer;
begin
  if p_user_id is null or p_action not in ('post', 'comment', 'report', 'like', 'book', 'slot')
     or p_hour_limit < 1 or p_hour_limit > 500 then
    raise exception 'Invalid community rate limit policy' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text || p_action, 0));
  v_hour := (v_now / 3600) * 3600;
  delete from private.community_action_limits
    where user_id = p_user_id and action = p_action and hour_start < v_hour - 86400;
  insert into private.community_action_limits as counters (user_id, action, hour_start, request_count)
    values (p_user_id, p_action, v_hour, 1)
    on conflict (user_id, action, hour_start)
    do update set request_count = counters.request_count + 1
    returning request_count into v_total;
  if v_total > p_hour_limit then
    return (v_hour + 3600 - v_now)::integer;
  end if;
  return 0;
end;
$$;
revoke all on function public.consume_community_action_limit(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.consume_community_action_limit(uuid, text, integer) to service_role;

create table if not exists public.community_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null references public.community_members(user_id),
  action text not null,
  target_id uuid not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

-- The backend uses a service key and applies object-level authorization itself.
-- Direct browser/mobile table access remains denied even with a valid user JWT.
alter table public.community_members enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_likes enable row level security;
alter table public.community_follows enable row level security;
alter table public.community_reports enable row level security;
alter table public.doctor_slots enable row level security;
alter table public.consultation_appointments enable row level security;
alter table public.community_audit enable row level security;

revoke all on public.community_members, public.community_posts, public.community_comments,
  public.community_likes, public.community_follows, public.community_reports,
  public.doctor_slots, public.consultation_appointments, public.community_audit from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-media', 'community-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']::text[])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('doctor-credentials', 'doctor-credentials', false, 5242880, array['image/jpeg']::text[])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read community media" on storage.objects;
create policy "Public can read community media" on storage.objects for select to anon, authenticated
using (bucket_id = 'community-media');

drop policy if exists "Only server writes community media" on storage.objects;
create policy "Only server writes community media" on storage.objects as restrictive
for insert to anon, authenticated with check (bucket_id <> 'community-media');
drop policy if exists "Only server updates community media" on storage.objects;
create policy "Only server updates community media" on storage.objects as restrictive
for update to anon, authenticated using (bucket_id <> 'community-media') with check (bucket_id <> 'community-media');
drop policy if exists "Only server deletes community media" on storage.objects;
create policy "Only server deletes community media" on storage.objects as restrictive
for delete to anon, authenticated using (bucket_id <> 'community-media');

drop policy if exists "Only server accesses doctor credentials" on storage.objects;
create policy "Only server accesses doctor credentials" on storage.objects as restrictive
for all to anon, authenticated using (bucket_id <> 'doctor-credentials')
with check (bucket_id <> 'doctor-credentials');

-- After signing in, bootstrap the owner's account once, using the real auth.users.id:
-- insert into public.community_members (user_id, display_name, role)
-- values ('YOUR_AUTH_USER_UUID', 'Admin BantuSehat', 'admin')
-- on conflict (user_id) do update set role = 'admin', doctor_status = 'none';

notify pgrst, 'reload schema';
