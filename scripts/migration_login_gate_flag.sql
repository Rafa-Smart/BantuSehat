-- Saklar pembatas login: ON = hanya akun uji boleh login, OFF = semua akun boleh login.
create table if not exists public.app_feature_flags (
  key         text primary key,
  enabled     boolean not null default false,
  description text,
  updated_at  timestamptz not null default now()
);
alter table public.app_feature_flags enable row level security;
revoke all on public.app_feature_flags from anon, authenticated;

insert into public.app_feature_flags (key, enabled, description)
values ('login_allowlist_only', true, 'ON = hanya 5 akun uji boleh login. OFF = semua akun boleh login.')
on conflict (key) do nothing;

create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  user_email text;
  gate_on boolean;
begin
  select enabled into gate_on from public.app_feature_flags where key = 'login_allowlist_only';
  if coalesce(gate_on, true) is false then
    return event;
  end if;
  user_email := lower(trim(event->'claims'->>'email'));
  if user_email is null or user_email not in (
    'pasien-juri-1@example.com', 'dokter-juri-1@example.com', 'admin-juri@example.com',
    'pasien-juri-2@example.com', 'dokter-juri-2@example.com'
  ) then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 400,
        'message', 'Saat ini karena masih mode lomba, tidak ada yang bisa masuk kecuali akun admin, dokter, dan pasien yang sudah disediakan di Catatan untuk Dewan Juri (silakan dewan juri cek catatannya). Bagi yang mau lihat demonya silakan lihat saja di repo untuk fitur dan gambar-gambarnya.'
      )
    );
  end if;
  return event;
end;
$$;

grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
grant select on public.app_feature_flags to supabase_auth_admin;
