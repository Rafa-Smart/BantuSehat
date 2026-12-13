-- Username unik untuk pencarian anggota + jadwal konsultasi bertipe (video / tatap muka)
-- dengan durasi 15-45 menit. Aman dijalankan ulang (idempotent).

-- 1. Username ---------------------------------------------------------------
alter table public.community_members add column if not exists username text;
alter table public.community_members add column if not exists username_changed_at timestamptz;

create or replace function public.community_generate_username(p_name text, p_user uuid)
returns text language plpgsql stable set search_path = public, pg_temp as $$
declare
  v_base text;
  v_hex text := replace(p_user::text, '-', '');
  v_candidate text;
  v_len int := 6;
begin
  v_base := trim(both '_' from regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]+', '_', 'g'));
  v_base := left(v_base, 12);
  if char_length(v_base) < 3 then v_base := 'user'; end if;
  loop
    v_candidate := v_base || '_' || left(v_hex, v_len);
    exit when not exists (select 1 from public.community_members where username = v_candidate)
      or v_len >= 12;
    v_len := v_len + 1;
  end loop;
  return left(v_candidate, 20);
end $$;

update public.community_members
   set username = public.community_generate_username(display_name, user_id)
 where username is null;

alter table public.community_members alter column username set not null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'community_members_username_format') then
    alter table public.community_members add constraint community_members_username_format
      check (username ~ '^[a-z0-9_]{3,20}$');
  end if;
end $$;
create unique index if not exists community_members_username_key on public.community_members (username);
create index if not exists community_members_username_prefix_idx
  on public.community_members (username text_pattern_ops);

-- Akun baru otomatis mendapat username dari nama tampilannya.
create or replace function public.community_assign_username()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.username is null then
    new.username := public.community_generate_username(new.display_name, new.user_id);
  end if;
  return new;
end $$;
drop trigger if exists community_members_assign_username on public.community_members;
create trigger community_members_assign_username
  before insert on public.community_members
  for each row execute function public.community_assign_username();

-- 2. Jadwal bertipe ----------------------------------------------------------
alter table public.doctor_slots add column if not exists kind text not null default 'video';
alter table public.doctor_slots add column if not exists location text not null default '';

do $$
declare v_name text;
begin
  select conname into v_name from pg_constraint
   where conrelid = 'public.doctor_slots'::regclass and contype = 'c'
     and conname <> 'doctor_slots_duration'
     and (pg_get_constraintdef(oid) like '%00:20:00%' or pg_get_constraintdef(oid) like '%20 minutes%');
  if v_name is not null then
    execute format('alter table public.doctor_slots drop constraint %I', v_name);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'doctor_slots_duration') then
    alter table public.doctor_slots add constraint doctor_slots_duration
      check (ends_at - starts_at between interval '15 minutes' and interval '45 minutes');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'doctor_slots_kind') then
    alter table public.doctor_slots add constraint doctor_slots_kind
      check (kind in ('video', 'in_person'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'doctor_slots_location') then
    alter table public.doctor_slots add constraint doctor_slots_location
      check (char_length(location) <= 160 and (kind <> 'in_person' or char_length(trim(location)) >= 3));
  end if;
end $$;
