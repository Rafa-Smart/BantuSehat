-- Token tautan Telegram sekali pakai (deep link /start link_<token>).
-- Hanya hash SHA-256 yang disimpan; tanpa akses klien (hanya service role dari backend).
create table if not exists public.telegram_link_tokens (
  token_hash text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists telegram_link_tokens_user_idx on public.telegram_link_tokens (user_id);
create index if not exists telegram_link_tokens_expires_idx on public.telegram_link_tokens (expires_at);

alter table public.telegram_link_tokens enable row level security;
-- Sengaja tanpa policy: anon/authenticated tidak punya akses; service role melewati RLS.
