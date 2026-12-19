-- Lock client-facing roles (anon, authenticated) down to what the apps need.
--
-- Web and Flutter never write tables, call RPCs, or upload to Storage directly:
-- every data path goes through the FastAPI backend, which uses the service role.
-- Therefore these revokes do not change app behaviour. They remove defence-in-depth
-- gaps reported by the Supabase security advisor:
--   DB-04  write privileges on every public table
--   DB-05  EXECUTE on trigger helpers and search RPCs exposed through PostgREST
--   DB-06  mutable search_path on three functions
--
-- Safe to re-run. Apply after migration_revoke_direct_client_writes.sql.
-- Rollback for one object, e.g.:
--   grant insert, update, delete on public.<table> to authenticated;
--   grant execute on function public.<name>(<args>) to anon, authenticated;
begin;

-- DB-04: no client role writes any public table.
do $$
declare
  table_name text;
begin
  for table_name in select tablename from pg_tables where schemaname = 'public' loop
    execute format(
      'revoke insert, update, delete, truncate on public.%I from anon, authenticated',
      table_name
    );
  end loop;
end;
$$;

-- New tables created by later migrations must not inherit client write grants.
alter default privileges in schema public
  revoke insert, update, delete, truncate on tables from anon, authenticated;

-- DB-05: keep the service role's access explicit before removing PUBLIC EXECUTE.
grant execute on function public.find_nearby_healthcare_facilities(double precision, double precision, double precision, facility_type) to service_role;
grant execute on function public.match_medical_guidelines(vector, double precision, integer, text, text) to service_role;
grant execute on function public.hybrid_search_medical_knowledge(text, vector, integer, double precision, double precision, text) to service_role;
grant execute on function public.hybrid_search_medicines(text, vector, integer, double precision, double precision) to service_role;

revoke execute on function public.find_nearby_healthcare_facilities(double precision, double precision, double precision, facility_type) from public, anon, authenticated;
revoke execute on function public.match_medical_guidelines(vector, double precision, integer, text, text) from public, anon, authenticated;
revoke execute on function public.hybrid_search_medical_knowledge(text, vector, integer, double precision, double precision, text) from public, anon, authenticated;
revoke execute on function public.hybrid_search_medicines(text, vector, integer, double precision, double precision) from public, anon, authenticated;

-- Trigger helpers run from table triggers, which do not need client EXECUTE.
revoke execute on function public.sync_community_comment_like_count() from public, anon, authenticated;
revoke execute on function public.sync_community_post_comment_count() from public, anon, authenticated;
revoke execute on function public.sync_community_post_like_count() from public, anon, authenticated;

-- DB-06: pin search_path on functions that lacked it.
alter function public.medicines_update_fts() set search_path = public, pg_temp;
alter function public.medical_knowledge_update_fts() set search_path = public, pg_temp;
alter function public.hybrid_search_medicines(text, vector, integer, double precision, double precision) set search_path = public, pg_temp;

commit;
