-- ROLLBACK untuk migration_rls_initplan_and_fk_indexes.sql (tidak ada di migrations.txt; jalankan manual
-- hanya bila perlu kembali). Mengembalikan ekspresi kebijakan ke `auth.uid()` tanpa bungkus dan menghapus
-- index buatan migrasi itu (pola nama idx_<tabel>_<kolom>_fk; per 2026-12-23 cloud belum punya index
-- dengan pola nama ini, jadi tidak ada index lain yang ikut terhapus).
do $$
declare
  p record;
  stmt text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') like '%( SELECT auth.uid() AS uid)%'
        or coalesce(with_check, '') like '%( SELECT auth.uid() AS uid)%')
  loop
    stmt := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if p.qual is not null then
      stmt := stmt || format(' using (%s)', replace(p.qual, '( SELECT auth.uid() AS uid)', 'auth.uid()'));
    end if;
    if p.with_check is not null then
      stmt := stmt || format(' with check (%s)', replace(p.with_check, '( SELECT auth.uid() AS uid)', 'auth.uid()'));
    end if;
    execute stmt;
  end loop;
end
$$;

do $$
declare
  i record;
begin
  for i in select schemaname, indexname from pg_indexes where schemaname = 'public' and indexname like 'idx\_%\_fk'
  loop
    execute format('drop index if exists %I.%I', i.schemaname, i.indexname);
  end loop;
end
$$;
