-- Migration: nomor HP terverifikasi lewat Telegram (Share Contact).
-- Nomor yang diketik pengguna belum terbukti miliknya; hanya nomor yang dibagikan
-- dari akun Telegram yang tertaut (telegram_chat_id) yang disimpan di kolom ini.
-- Safe to rerun. Terapkan SEBELUM backend versi ini dijalankan.

begin;

alter table public.profiles
    add column if not exists telegram_verified_phone text;

-- Satu nomor hanya boleh terverifikasi untuk satu akun.
create unique index if not exists idx_profiles_telegram_verified_phone
    on public.profiles (telegram_verified_phone)
    where telegram_verified_phone is not null;

commit;
