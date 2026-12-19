-- Give public SOAP sharing links a lifetime.
--
-- Existing links keep expires_at = NULL and stay valid until the patient revokes
-- them, exactly as before. Only links created after this migration receive the
-- default 7-day lifetime; the backend rejects a link once expires_at has passed.
-- Safe to re-run. Apply after migration_soap_sharing.sql and
-- migration_soap_share_bundles.sql.
begin;

alter table public.soap_shares
  add column if not exists expires_at timestamptz;
alter table public.soap_shares
  alter column expires_at set default (now() + interval '7 days');

alter table public.soap_share_bundles
  add column if not exists expires_at timestamptz;
alter table public.soap_share_bundles
  alter column expires_at set default (now() + interval '7 days');

commit;
