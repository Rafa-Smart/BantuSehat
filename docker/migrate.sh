#!/bin/sh
# Jalankan migrasi dari scripts/migrations.txt secara berurutan, sekali saja per file.
# Catatan di bantusehat_meta.schema_migrations (skema ini tidak diekspos PostgREST).
# Dipakai oleh layanan `migrate` di docker-compose.yml dan oleh `./bantusehat db migrate --cloud`.
#
# MIGRATE_MODE:
#   apply     (bawaan) jalankan migrasi yang belum tercatat
#   plan      hanya tampilkan yang akan dijalankan; tidak mengubah apa pun
#   baseline  catat migrasi sebagai sudah diterapkan TANPA menjalankannya
#             (untuk database yang skemanya dulu diterapkan manual);
#             MIGRATE_BASELINE_UPTO=<berkas> membatasi sampai berkas itu (inklusif)
# MIGRATE_GUARD_EXISTING=1 menolak mode apply/plan bila database sudah berisi tabel
#   tetapi belum punya catatan migrasi (mencegah menjalankan ulang semuanya di cloud);
#   berlaku juga untuk plan, supaya rencana tidak menyesatkan.
set -eu

REPO="${REPO_DIR:-/repo}"
MANIFEST="$REPO/scripts/migrations.txt"
MODE="${MIGRATE_MODE:-apply}"
UPTO="${MIGRATE_BASELINE_UPTO:-}"
export PGHOST="${PGHOST:-db}" PGUSER="${PGUSER:-postgres}" PGDATABASE="${PGDATABASE:-postgres}"

case "$MODE" in
  apply|plan|baseline) ;;
  *) echo "✗ MIGRATE_MODE tidak dikenal: $MODE"; exit 1 ;;
esac

psql_run() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }

have_ledger=$(psql -X -tA -c "select to_regclass('bantusehat_meta.schema_migrations') is not null")

if [ "$MODE" != "plan" ]; then
  psql_run <<'SQL'
create schema if not exists bantusehat_meta;
revoke all on schema bantusehat_meta from public;
create table if not exists bantusehat_meta.schema_migrations (
  filename   text primary key,
  checksum   text not null,
  applied_at timestamptz not null default now()
);
SQL
  have_ledger=t
fi

if [ "${MIGRATE_GUARD_EXISTING:-0}" = "1" ] && [ "$MODE" != "baseline" ]; then
  tables=$(psql -X -tA -c "select count(*) from pg_tables where schemaname = 'public'")
  recorded_count=0
  if [ "$have_ledger" = "t" ]; then
    recorded_count=$(psql -X -tA -c "select count(*) from bantusehat_meta.schema_migrations")
  fi
  if [ "$tables" != "0" ] && [ "$recorded_count" = "0" ]; then
    echo "✗ Database ini sudah berisi $tables tabel tetapi belum punya catatan migrasi."
    echo "  Menjalankan semua migrasi lagi bisa merusak data. Catat dulu migrasi yang sudah"
    echo "  diterapkan: MIGRATE_MODE=baseline MIGRATE_BASELINE_UPTO=<berkas terakhir yang sudah diterapkan>"
    exit 3
  fi
fi

applied=0
kept=0
pending=0
stop=0
while IFS= read -r line || [ -n "$line" ]; do
  file=$(printf '%s' "$line" | tr -d '\r' | sed 's/#.*//' | tr -d ' \t')
  [ -z "$file" ] && continue
  case "$file" in
    *[!a-z0-9_.]*) echo "✗ Nama migrasi tidak valid di manifest: $file"; exit 1 ;;
  esac
  path="$REPO/scripts/$file"
  [ -f "$path" ] || { echo "✗ File migrasi tidak ditemukan: scripts/$file"; exit 1; }
  sum=$(sha256sum "$path" | cut -d' ' -f1)
  recorded=""
  if [ "$have_ledger" = "t" ]; then
    recorded=$(psql -X -tA -c "select checksum from bantusehat_meta.schema_migrations where filename = '$file'")
  fi
  if [ -n "$recorded" ]; then
    kept=$((kept + 1))
    if [ "$recorded" != "$sum" ]; then
      echo "⚠ $file berubah setelah dijalankan. Tidak dijalankan ulang; buat file migrasi baru untuk perubahan skema."
    fi
    continue
  fi
  if [ "$MODE" = "baseline" ] && [ "$stop" = "1" ]; then
    pending=$((pending + 1))
    continue
  fi
  case "$MODE" in
    plan)
      echo "• akan dijalankan: $file"
      pending=$((pending + 1))
      ;;
    baseline)
      psql_run -c "insert into bantusehat_meta.schema_migrations (filename, checksum) values ('$file', '$sum')"
      echo "• dicatat sebagai sudah diterapkan: $file"
      applied=$((applied + 1))
      if [ -n "$UPTO" ] && [ "$file" = "$UPTO" ]; then stop=1; fi
      ;;
    apply)
      echo "→ Menjalankan $file"
      psql_run -f "$path"
      psql_run -c "insert into bantusehat_meta.schema_migrations (filename, checksum) values ('$file', '$sum')"
      applied=$((applied + 1))
      ;;
  esac
done < "$MANIFEST"

if [ "$MODE" = "baseline" ] && [ -n "$UPTO" ] && [ "$stop" != "1" ]; then
  echo "✗ Berkas batas baseline tidak ada di manifest: $UPTO"
  exit 1
fi

# File migrasi yang belum masuk manifest tidak pernah dijalankan: beri tahu developer.
for path in "$REPO"/scripts/migration_*.sql; do
  name=$(basename "$path")
  grep -qx "$name" "$MANIFEST" || echo "⚠ $name belum terdaftar di scripts/migrations.txt sehingga tidak dijalankan."
done

if [ "$MODE" = "plan" ]; then
  echo "✓ Rencana: $pending migrasi akan dijalankan, $kept sudah ada."
  exit 0
fi

# PostgREST memuat ulang cache skema agar tabel/fungsi baru langsung terlihat.
psql_run -c "notify pgrst, 'reload schema'"

if [ "$MODE" = "baseline" ]; then
  echo "✓ Baseline selesai: $applied dicatat, $pending sisa menunggu dijalankan."
else
  echo "✓ Migrasi selesai: $applied baru dijalankan, $kept sudah ada sebelumnya."
fi
