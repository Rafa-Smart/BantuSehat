-- BantuSehat community social v2 migration (no repost).
-- Run in Supabase SQL Editor BEFORE deploying the updated backend.
-- Adds: denormalized like/comment counters + triggers, server-side community_feed RPC
-- (new/hot/top), saved posts, threaded comments (depth <= 3, edit, soft-delete, likes, reports),
-- and expanded rate-limit action allowlist.

-- 1. Denormalized counters on community_posts
alter table public.community_posts
  add column if not exists like_count integer not null default 0,
  add column if not exists comment_count integer not null default 0;

-- One-time backfill for existing rows
update public.community_posts p set
  like_count = (
    select count(*)::integer from public.community_likes l where l.post_id = p.id
  ),
  comment_count = (
    select count(*)::integer from public.community_comments c
    where c.post_id = p.id and c.hidden_at is null
  );

create index if not exists community_posts_top_idx
  on public.community_posts (like_count desc, created_at desc)
  where hidden_at is null;

-- Trigger: maintain community_posts.like_count atomically
create or replace function public.sync_community_post_like_count()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.community_posts set like_count = like_count + 1 where id = new.post_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.community_posts set like_count = greatest(0, like_count - 1) where id = old.post_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_community_likes_count on public.community_likes;
create trigger trg_community_likes_count
  after insert or delete on public.community_likes
  for each row execute function public.sync_community_post_like_count();

-- 2. Saved posts (bookmarks)
create table if not exists public.community_saves (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.community_members(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists community_saves_user_idx
  on public.community_saves (user_id, created_at desc);

alter table public.community_saves enable row level security;
revoke all on public.community_saves from anon, authenticated;

-- 3. Threaded comments (parent_id, depth <= 3, like_count, edited_at, deleted_at)
alter table public.community_comments
  add column if not exists parent_id uuid references public.community_comments(id) on delete cascade,
  add column if not exists depth smallint not null default 0 check (depth between 0 and 3),
  add column if not exists like_count integer not null default 0,
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz;

create index if not exists community_comments_parent_idx
  on public.community_comments (post_id, parent_id, created_at);

-- Trigger: maintain community_posts.comment_count on insert/delete/hide/soft-delete
create or replace function public.sync_community_post_comment_count()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_was_visible boolean;
  v_is_visible boolean;
begin
  if tg_op = 'INSERT' then
    if new.hidden_at is null and new.deleted_at is null then
      update public.community_posts set comment_count = comment_count + 1 where id = new.post_id;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if old.hidden_at is null and old.deleted_at is null then
      update public.community_posts set comment_count = greatest(0, comment_count - 1) where id = old.post_id;
    end if;
    return old;
  elsif tg_op = 'UPDATE' then
    v_was_visible := (old.hidden_at is null and old.deleted_at is null);
    v_is_visible := (new.hidden_at is null and new.deleted_at is null);
    if v_was_visible and not v_is_visible then
      update public.community_posts set comment_count = greatest(0, comment_count - 1) where id = new.post_id;
    elsif not v_was_visible and v_is_visible then
      update public.community_posts set comment_count = comment_count + 1 where id = new.post_id;
    end if;
    return new;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_community_comments_count on public.community_comments;
create trigger trg_community_comments_count
  after insert or update of hidden_at, deleted_at or delete on public.community_comments
  for each row execute function public.sync_community_post_comment_count();

-- 4. Comment likes + counter trigger
create table if not exists public.community_comment_likes (
  comment_id uuid not null references public.community_comments(id) on delete cascade,
  user_id uuid not null references public.community_members(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

alter table public.community_comment_likes enable row level security;
revoke all on public.community_comment_likes from anon, authenticated;

create or replace function public.sync_community_comment_like_count()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.community_comments set like_count = like_count + 1 where id = new.comment_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.community_comments set like_count = greatest(0, like_count - 1) where id = old.comment_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_community_comment_likes_count on public.community_comment_likes;
create trigger trg_community_comment_likes_count
  after insert or delete on public.community_comment_likes
  for each row execute function public.sync_community_comment_like_count();

-- 5. Comment reports
create table if not exists public.community_comment_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.community_members(user_id) on delete cascade,
  comment_id uuid not null references public.community_comments(id) on delete cascade,
  reason text not null check (char_length(reason) between 5 and 500),
  status text not null default 'open' check (status in ('open', 'dismissed', 'hidden')),
  reviewed_by uuid references public.community_members(user_id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (reporter_id, comment_id)
);

alter table public.community_comment_reports enable row level security;
revoke all on public.community_comment_reports from anon, authenticated;

-- 6. Expand rate-limit action allowlist (table constraint + RPC)
alter table private.community_action_limits
  drop constraint if exists community_action_limits_action_check;

alter table private.community_action_limits
  add constraint community_action_limits_action_check
  check (action in ('post', 'comment', 'report', 'like', 'book', 'slot', 'save', 'comment_like', 'comment_edit', 'dm_start', 'dm_send'));

create or replace function public.consume_community_action_limit(
  p_user_id uuid, p_action text, p_hour_limit integer
) returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  v_now bigint := floor(extract(epoch from pg_catalog.clock_timestamp()))::bigint;
  v_hour bigint;
  v_total integer;
begin
  if p_user_id is null
     or p_action not in ('post', 'comment', 'report', 'like', 'book', 'slot', 'save', 'comment_like', 'comment_edit', 'dm_start', 'dm_send')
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

-- 7. Server-side ranked feed RPC (new | hot | top) with viewer_liked / viewer_saved
create or replace function public.community_feed(
  p_viewer uuid default null,
  p_sort text default 'new',
  p_limit integer default 20,
  p_offset integer default 0,
  p_before timestamptz default null
) returns table (
  id uuid,
  caption text,
  anonymous boolean,
  image_path text,
  created_at timestamptz,
  like_count integer,
  comment_count integer,
  author_user_id uuid,
  author_display_name text,
  author_role text,
  author_specialty text,
  viewer_is_author boolean,
  viewer_liked boolean,
  viewer_saved boolean
) language sql stable security definer set search_path = '' as $$
  select
    p.id,
    p.caption,
    p.anonymous,
    p.image_path,
    p.created_at,
    p.like_count,
    p.comment_count,
    case when p.anonymous and m.role <> 'doctor' then null else m.user_id end as author_user_id,
    case when p.anonymous and m.role <> 'doctor' then 'Anggota anonim' else m.display_name end as author_display_name,
    case when p.anonymous and m.role <> 'doctor' then 'patient' else m.role end as author_role,
    case when p.anonymous and m.role <> 'doctor' then null else m.specialty end as author_specialty,
    (p_viewer is not null and p.author_id = p_viewer) as viewer_is_author,
    (p_viewer is not null and exists (
      select 1 from public.community_likes l where l.post_id = p.id and l.user_id = p_viewer
    )) as viewer_liked,
    (p_viewer is not null and exists (
      select 1 from public.community_saves s where s.post_id = p.id and s.user_id = p_viewer
    )) as viewer_saved
  from public.community_posts p
  join public.community_members m on m.user_id = p.author_id
  where p.hidden_at is null
    and (p_sort <> 'new' or p_before is null or p.created_at < p_before)
  order by
    case when p_sort = 'top' then p.like_count::double precision else 0 end desc,
    case when p_sort = 'hot' then
      (p.like_count + 2 * p.comment_count)::double precision
      / power(greatest(extract(epoch from (pg_catalog.now() - p.created_at)) / 3600.0, 0) + 2.0, 1.5)
    else 0 end desc,
    p.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 30)
  offset case when p_sort = 'new' then 0 else least(greatest(coalesce(p_offset, 0), 0), 100) end;
$$;

revoke all on function public.community_feed(uuid, text, integer, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.community_feed(uuid, text, integer, integer, timestamptz) to service_role;
