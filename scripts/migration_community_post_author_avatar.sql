-- Komunitas: foto profil penulis ikut tampil di RPC feed (community_feed).
drop function if exists public.community_feed(uuid, text, integer, integer, timestamptz);

create function public.community_feed(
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
  media_items jsonb,
  created_at timestamptz,
  like_count integer,
  comment_count integer,
  author_user_id uuid,
  author_display_name text,
  author_role text,
  author_specialty text,
  author_avatar_path text,
  viewer_is_author boolean,
  viewer_liked boolean,
  viewer_saved boolean
) language sql stable security definer set search_path = '' as $$
  select
    p.id,
    p.caption,
    p.anonymous,
    p.image_path,
    p.media_items,
    p.created_at,
    p.like_count,
    p.comment_count,
    case when p.anonymous and m.role <> 'doctor' then null else m.user_id end as author_user_id,
    case when p.anonymous and m.role <> 'doctor' then 'Anggota anonim' else m.display_name end as author_display_name,
    case when p.anonymous and m.role <> 'doctor' then 'patient' else m.role end as author_role,
    case when p.anonymous and m.role <> 'doctor' then null else m.specialty end as author_specialty,
    case when p.anonymous and m.role <> 'doctor' then null else m.avatar_path end as author_avatar_path,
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
