-- Komunitas: foto profil anggota/dokter, dan hitungan pengikut/mengikuti untuk tampilan profil.
alter table public.community_members add column if not exists avatar_path text;

-- Hitungan pengikut (followed_id) butuh indeks sendiri; PK (follower_id, followed_id) hanya menutupi follower_id.
create index if not exists community_follows_followed_idx on public.community_follows (followed_id);

create or replace function public.community_follow_counts(p_user_id uuid)
returns table(followers_count bigint, following_count bigint)
language sql stable security definer set search_path = '' as $$
  select
    (select count(*) from public.community_follows where followed_id = p_user_id) as followers_count,
    (select count(*) from public.community_follows where follower_id = p_user_id) as following_count;
$$;

grant execute on function public.community_follow_counts(uuid) to service_role;
