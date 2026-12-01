-- BantuSehat community media v3 migration: Multi-foto (hingga 5) + Video (MP4/WebM/MOV).
-- Jalankan di Supabase SQL Editor sebelum menggunakan fitur multi-foto dan upload video.

alter table public.community_posts
  add column if not exists media_items jsonb not null default '[]'::jsonb;

-- Backfill posting lama yang hanya memiliki image_path tunggal
update public.community_posts
set media_items = jsonb_build_array(
  jsonb_build_object('path', image_path, 'type', 'image', 'mime', 'image/jpeg')
)
where image_path is not null
  and (media_items is null or media_items = '[]'::jsonb);

-- Perluas bucket community-media agar mendukung video (maks 25 MB)
update storage.buckets
set
  file_size_limit = 26214400,
  allowed_mime_types = array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
where id = 'community-media';

-- Perbarui RPC community_feed agar mengembalikan media_items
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
