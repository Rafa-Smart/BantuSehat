-- Performa: (1) kebijakan RLS memanggil auth.uid() sekali per query, bukan per baris;
-- (2) index untuk foreign key satu kolom yang belum ter-index (join, ON DELETE CASCADE, filter pemilik).
--
-- (1) Logika kebijakan TIDAK berubah. ALTER POLICY hanya mengganti ekspresi USING / WITH CHECK;
--     nama, perintah, peran, dan sifat PERMISSIVE/RESTRICTIVE tetap. `auth.uid()` dibungkus menjadi
--     `(select auth.uid())` sehingga Postgres menghitungnya sekali (InitPlan), sesuai saran Supabase
--     (advisor auth_rls_initplan). Idempoten: kebijakan yang sudah dibungkus dilewati.
-- (2) Index dibuat hanya bila belum ada (if not exists); hanya FK satu kolom di skema public yang belum punya index dengan
--     kolom itu sebagai kolom pertama. Aman dijalankan ulang.

do $$
declare
  p record;
  new_qual text;
  new_check text;
  stmt text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') ~ 'auth\.uid\(\)' or coalesce(with_check, '') ~ 'auth\.uid\(\)')
  loop
    -- Sudah dibungkus (bentuk tersimpan Postgres: "( SELECT auth.uid() AS uid)"): lewati.
    if coalesce(p.qual, '') ~* 'select\s+auth\.uid\(\)' or coalesce(p.with_check, '') ~* 'select\s+auth\.uid\(\)' then
      continue;
    end if;
    new_qual := replace(p.qual, 'auth.uid()', '(select auth.uid())');
    new_check := replace(p.with_check, 'auth.uid()', '(select auth.uid())');
    stmt := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if new_qual is not null then
      stmt := stmt || format(' using (%s)', new_qual);
    end if;
    if new_check is not null then
      stmt := stmt || format(' with check (%s)', new_check);
    end if;
    execute stmt;
  end loop;
end
$$;

do $$
declare
  fk record;
  index_name text;
begin
  for fk in
    select c.conrelid::regclass as tbl, cls.relname as table_name, a.attname as column_name
    from pg_constraint c
    join pg_class cls on cls.oid = c.conrelid
    join pg_namespace n on n.oid = cls.relnamespace
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f'
      and n.nspname = 'public'
      and array_length(c.conkey, 1) = 1
      and not exists (
        select 1 from pg_index i
        where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1]
      )
  loop
    index_name := left(format('idx_%s_%s_fk', fk.table_name, fk.column_name), 63);
    execute format('create index if not exists %I on %s (%I)', index_name, fk.tbl, fk.column_name);
  end loop;
end
$$;
