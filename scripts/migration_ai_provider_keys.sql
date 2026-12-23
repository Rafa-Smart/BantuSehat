-- Migration: kunci API penyedia AI (Gemini, Groq, OpenCode) yang berotasi otomatis.
-- Kunci disimpan TERENKRIPSI (AES-GCM, DATA_ENCRYPTION_KEY) oleh backend/CLI; tabel ini tidak
-- pernah berisi kunci polos. Hanya service role (backend) yang bisa membaca atau menulis.
-- Tambah kunci lewat: ./bantusehat keys add <penyedia>. Safe to rerun.

begin;

create table if not exists public.ai_provider_keys (
    id                   uuid primary key default gen_random_uuid(),
    provider             text not null check (provider in ('gemini', 'groq', 'opencode')),
    label                text not null default '',
    key_ciphertext       text not null,
    key_hash             text not null,
    key_hint             text not null default '',
    status               text not null default 'active' check (status in ('active', 'disabled', 'invalid')),
    priority             integer not null default 100,
    cooldown_until       timestamptz,
    consecutive_failures integer not null default 0,
    last_error_code      integer,
    last_error_at        timestamptz,
    last_used_at         timestamptz,
    created_at           timestamptz not null default now(),
    updated_at           timestamptz not null default now()
);

-- Satu kunci hanya boleh tercatat sekali, walau diberi label berbeda.
create unique index if not exists idx_ai_provider_keys_hash
    on public.ai_provider_keys (key_hash);

-- RLS aktif tanpa kebijakan = tidak ada akses lewat anon/authenticated; service role melewati RLS.
alter table public.ai_provider_keys enable row level security;
revoke all on table public.ai_provider_keys from anon, authenticated;

comment on table public.ai_provider_keys is
    'Kunci API AI terenkripsi untuk rotasi otomatis. Jangan pernah menaruh kunci polos di sini.';

commit;
