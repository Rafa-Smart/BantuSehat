-- Personal account label synced across web/mobile for the same authenticated user.
-- This is display-only metadata and never grants access to another patient's records.
begin;

alter table public.profiles
  add column if not exists account_label text;

alter table public.profiles
  drop constraint if exists profiles_account_label_length;
alter table public.profiles
  add constraint profiles_account_label_length
  check (account_label is null or char_length(btrim(account_label)) <= 32);

commit;
