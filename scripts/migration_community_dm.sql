-- Run after migration_community_consultation.sql and migration_community_social_v2.sql.
-- Direct table access stays denied; the backend uses its service role and checks participants.
alter table private.community_action_limits drop constraint if exists community_action_limits_action_check;
alter table private.community_action_limits add constraint community_action_limits_action_check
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

create table if not exists public.community_dm_threads (
  id uuid primary key default gen_random_uuid(),
  member_low uuid not null references public.community_members(user_id) on delete cascade,
  member_high uuid not null references public.community_members(user_id) on delete cascade,
  requested_by uuid not null references public.community_members(user_id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'active', 'declined')),
  last_message_at timestamptz,
  last_message_preview text not null default '',
  last_message_sender_id uuid references public.community_members(user_id) on delete set null,
  unread_low integer not null default 0 check (unread_low >= 0),
  unread_high integer not null default 0 check (unread_high >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_dm_pair_order check (member_low < member_high),
  constraint community_dm_requester_in_pair check (requested_by in (member_low, member_high)),
  unique (member_low, member_high)
);
create index if not exists community_dm_low_inbox_idx on public.community_dm_threads (member_low, last_message_at desc);
create index if not exists community_dm_high_inbox_idx on public.community_dm_threads (member_high, last_message_at desc);

create table if not exists public.community_dm_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.community_dm_threads(id) on delete cascade,
  sender_id uuid not null references public.community_members(user_id) on delete cascade,
  client_nonce uuid not null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (thread_id, sender_id, client_nonce)
);
create index if not exists community_dm_messages_thread_idx on public.community_dm_messages (thread_id, created_at desc, id desc);

create table if not exists public.community_dm_blocks (
  blocker_id uuid not null references public.community_members(user_id) on delete cascade,
  blocked_id uuid not null references public.community_members(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.community_dm_threads enable row level security;
alter table public.community_dm_messages enable row level security;
alter table public.community_dm_blocks enable row level security;
revoke all on public.community_dm_threads, public.community_dm_messages, public.community_dm_blocks from anon, authenticated;

create or replace function public.community_dm_send(p_actor uuid, p_thread uuid, p_body text, p_nonce uuid)
returns public.community_dm_messages language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_thread public.community_dm_threads;
  v_message public.community_dm_messages;
  v_peer uuid;
begin
  if p_actor is null or p_thread is null or p_nonce is null or char_length(btrim(coalesce(p_body, ''))) not between 1 and 2000 then
    raise exception 'Invalid DM input' using errcode = '22023';
  end if;
  select * into v_thread from public.community_dm_threads where id = p_thread for update;
  if not found or p_actor not in (v_thread.member_low, v_thread.member_high) then
    raise exception 'Conversation unavailable' using errcode = 'P0001';
  end if;
  v_peer := case when p_actor = v_thread.member_low then v_thread.member_high else v_thread.member_low end;
  if v_thread.status = 'pending' and v_thread.last_message_at is not null then
    select * into v_message from public.community_dm_messages
      where thread_id = p_thread and sender_id = p_actor and client_nonce = p_nonce;
    if found then return v_message; end if;
  end if;
  if v_thread.status = 'declined' or (v_thread.status = 'pending' and (p_actor <> v_thread.requested_by or v_thread.last_message_at is not null)) or exists (
    select 1 from public.community_dm_blocks
    where (blocker_id = p_actor and blocked_id = v_peer) or (blocker_id = v_peer and blocked_id = p_actor)
  ) then
    raise exception 'Conversation unavailable' using errcode = 'P0001';
  end if;
  insert into public.community_dm_messages (thread_id, sender_id, client_nonce, body)
  values (p_thread, p_actor, p_nonce, btrim(p_body))
  on conflict (thread_id, sender_id, client_nonce) do nothing
  returning * into v_message;
  if v_message.id is null then
    select * into v_message from public.community_dm_messages
    where thread_id = p_thread and sender_id = p_actor and client_nonce = p_nonce;
    return v_message;
  end if;
  update public.community_dm_threads set
    last_message_at = v_message.created_at,
    last_message_preview = left(v_message.body, 120),
    last_message_sender_id = p_actor,
    unread_low = unread_low + case when v_peer = member_low then 1 else 0 end,
    unread_high = unread_high + case when v_peer = member_high then 1 else 0 end,
    updated_at = now()
  where id = p_thread;
  return v_message;
end;
$$;

create or replace function public.community_dm_start(p_actor uuid, p_other uuid, p_body text, p_nonce uuid)
returns uuid language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_thread uuid;
  v_status text;
  v_requested_by uuid;
begin
  if p_actor is null or p_other is null or p_actor = p_other then
    raise exception 'Invalid participants' using errcode = '22023';
  end if;
  if (select count(*) from public.community_members where user_id in (p_actor, p_other)) <> 2 or exists (
    select 1 from public.community_dm_blocks
    where (blocker_id = p_actor and blocked_id = p_other) or (blocker_id = p_other and blocked_id = p_actor)
  ) then
    raise exception 'Conversation unavailable' using errcode = 'P0001';
  end if;
  insert into public.community_dm_threads (member_low, member_high, requested_by)
  values (least(p_actor, p_other), greatest(p_actor, p_other), p_actor)
  on conflict (member_low, member_high) do nothing
  returning id into v_thread;
  if v_thread is null then
    select id, status, requested_by into v_thread, v_status, v_requested_by
      from public.community_dm_threads
      where member_low = least(p_actor, p_other) and member_high = greatest(p_actor, p_other)
      for update;
    if v_status = 'declined' then
      if p_actor = v_requested_by then
        raise exception 'Request was declined' using errcode = 'P0001';
      end if;
      update public.community_dm_threads set status = 'active', updated_at = now()
        where id = v_thread;
    end if;
  end if;
  perform public.community_dm_send(p_actor, v_thread, p_body, p_nonce);
  return v_thread;
end;
$$;

create or replace function public.community_dm_decide(p_actor uuid, p_thread uuid, p_accept boolean)
returns text language plpgsql security invoker set search_path = public, pg_temp as $$
declare v_thread public.community_dm_threads;
begin
  select * into v_thread from public.community_dm_threads where id = p_thread for update;
  if not found or p_actor not in (v_thread.member_low, v_thread.member_high) or p_actor = v_thread.requested_by then
    raise exception 'Request unavailable' using errcode = 'P0001';
  end if;
  if v_thread.status <> 'pending' then return v_thread.status; end if;
  update public.community_dm_threads set status = case when p_accept then 'active' else 'declined' end,
    updated_at = now() where id = p_thread;
  return case when p_accept then 'active' else 'declined' end;
end;
$$;

create or replace function public.community_dm_mark_read(p_actor uuid, p_thread uuid)
returns boolean language plpgsql security invoker set search_path = public, pg_temp as $$
declare v_thread public.community_dm_threads;
begin
  select * into v_thread from public.community_dm_threads where id = p_thread for update;
  if not found or p_actor not in (v_thread.member_low, v_thread.member_high) then
    raise exception 'Conversation unavailable' using errcode = 'P0001';
  end if;
  update public.community_dm_messages set read_at = now()
    where thread_id = p_thread and sender_id <> p_actor and read_at is null;
  update public.community_dm_threads set
    unread_low = case when p_actor = member_low then 0 else unread_low end,
    unread_high = case when p_actor = member_high then 0 else unread_high end
    where id = p_thread;
  return true;
end;
$$;

revoke all on function public.community_dm_send(uuid, uuid, text, uuid),
  public.community_dm_start(uuid, uuid, text, uuid),
  public.community_dm_decide(uuid, uuid, boolean),
  public.community_dm_mark_read(uuid, uuid) from public, anon, authenticated;
grant execute on function public.community_dm_send(uuid, uuid, text, uuid),
  public.community_dm_start(uuid, uuid, text, uuid),
  public.community_dm_decide(uuid, uuid, boolean),
  public.community_dm_mark_read(uuid, uuid) to service_role;
