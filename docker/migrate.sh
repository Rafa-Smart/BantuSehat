#!/bin/sh
# Jalankan migrasi dari scripts/migrations.txt secara berurutan, sekali saja per file.
# Catatan di bantusehat_meta.schema_migrations (skema ini tidak diekspos PostgREST).
# Dipakai oleh layanan `migrate` di docker-compose.yml.
set -eu

MANIFEST=/repo/scripts/migrations.txt
export PGHOST="${PGHOST:-db}" PGUSER="${PGUSER:-postgres}" PGDATABASE="${PGDATABASE:-postgres}"

psql_run() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }

psql_run <<'SQL'
create schema if not exists bantusehat_meta;
revoke all on schema bantusehat_meta from public;
create table if not exists bantusehat_meta.schema_migrations (
  filename   text primary key,
  checksum   text not null,
  applied_at timestamptz not null default now()
);
SQL

applied=0
kept=0
while IFS= read -r line || [ -n "$line" ]; do
  file=$(printf '%s' "$line" | tr -d '\r' | sed 's/#.*//' | tr -d ' \t')
  [ -z "$file" ] && continue
  case "$file" in
    *[!a-z0-9_.]*) echo "✗ Nama migrasi tidak valid di manifest: $file"; exit 1 ;;
  esac
  path="/repo/scripts/$file"
  [ -f "$path" ] || { echo "✗ File migrasi tidak ditemukan: scripts/$file"; exit 1; }
  sum=$(sha256sum "$path" | cut -d' ' -f1)
  recorded=$(psql -X -tA -c "select checksum from bantusehat_meta.schema_migrations where filename = '$file'")
  if [ -n "$recorded" ]; then
    kept=$((kept + 1))
    if [ "$recorded" != "$sum" ]; then
      echo "⚠ $file berubah setelah dijalankan. Tidak dijalankan ulang; buat file migrasi baru untuk perubahan skema."
    fi
    continue
  fi
  echo "→ Menjalankan $file"
  psql_run -f "$path"
  psql_run -c "insert into bantusehat_meta.schema_migrations (filename, checksum) values ('$file', '$sum')"
  applied=$((applied + 1))
done < "$MANIFEST"

# File migrasi yang belum masuk manifest tidak pernah dijalankan: beri tahu developer.
for path in /repo/scripts/migration_*.sql; do
  name=$(basename "$path")
  grep -qx "$name" "$MANIFEST" || echo "⚠ $name belum terdaftar di scripts/migrations.txt sehingga tidak dijalankan."
done

# PostgREST memuat ulang cache skema agar tabel/fungsi baru langsung terlihat.
psql_run -c "notify pgrst, 'reload schema'"

echo "✓ Migrasi selesai: $applied baru dijalankan, $kept sudah ada sebelumnya."
