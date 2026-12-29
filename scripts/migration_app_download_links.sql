-- Tautan unduh aplikasi (APK Android) yang dibaca halaman /unduh.
-- Ganti nilainya langsung di tabel ini; web mengambil ulang dalam sekitar satu menit tanpa deploy.
create table if not exists public.app_download_links (
  platform     text primary key check (platform in ('android')),
  apk_url      text not null check (apk_url ~ '^https://'),
  releases_url text check (releases_url is null or releases_url ~ '^https://'),
  is_active    boolean not null default true,
  updated_at   timestamptz not null default now()
);

alter table public.app_download_links enable row level security;
revoke all on public.app_download_links from anon, authenticated;
grant select on public.app_download_links to anon, authenticated;

drop policy if exists app_download_links_public_read on public.app_download_links;
create policy app_download_links_public_read on public.app_download_links
  for select to anon, authenticated using (is_active);

insert into public.app_download_links (platform, apk_url, releases_url)
values (
  'android',
  'https://github.com/Rafa-Smart/BantuSehat/releases/latest/download/BantuSehat.apk',
  'https://github.com/Rafa-Smart/BantuSehat/releases'
)
on conflict (platform) do nothing;
