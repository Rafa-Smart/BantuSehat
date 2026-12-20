-- Sumber: github.com/supabase/supabase docker/volumes/db/roles.sql (Apache-2.0).
-- Khusus docker compose lokal; password berasal dari POSTGRES_PASSWORD dev.
-- supabase_functions_admin tidak dipakai (Edge Functions tidak dijalankan lokal).
\set pgpass `echo "$POSTGRES_PASSWORD"`

ALTER USER authenticator WITH PASSWORD :'pgpass';
ALTER USER pgbouncer WITH PASSWORD :'pgpass';
ALTER USER supabase_auth_admin WITH PASSWORD :'pgpass';
ALTER USER supabase_storage_admin WITH PASSWORD :'pgpass';
