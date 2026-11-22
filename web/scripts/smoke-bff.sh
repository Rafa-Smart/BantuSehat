#!/usr/bin/env bash
# Smoke test BFF terhadap server dev (npm run dev). Kredensial uji lewat env, tidak disimpan.
# Pakai: TEST_EMAIL=... TEST_PASSWORD=... bash scripts/smoke-bff.sh
set -u
BASE="${BASE_URL:-http://localhost:3000}"
JAR="$(mktemp)"
trap 'rm -f "$JAR"' EXIT
H=(-H "Origin: $BASE" -H "x-healty-csrf: 1" -H "Content-Type: application/json")

echo "1) health via proxy (publik):"
curl -s -o /dev/null -w "   HTTP %{http_code}\n" "$BASE/api/healty/health"

echo "2) path di luar allow-list harus 404:"
curl -s -o /dev/null -w "   HTTP %{http_code}\n" "$BASE/api/healty/admin/x"

echo "3) mutasi tanpa CSRF harus 403:"
curl -s -o /dev/null -w "   HTTP %{http_code}\n" -X POST -H "Content-Type: application/json" -d '{}' "$BASE/api/auth/login"

echo "4) login email salah format harus 400:"
curl -s -w "\n   HTTP %{http_code}\n" -X POST "${H[@]}" -d '{"email":"x","password":"y"}' "$BASE/api/auth/login"

if [ -n "${TEST_EMAIL:-}" ] && [ -n "${TEST_PASSWORD:-}" ]; then
  echo "5) login sungguhan:"
  curl -s -c "$JAR" -w "\n   HTTP %{http_code}\n" -X POST "${H[@]}" \
    -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" "$BASE/api/auth/login"
  echo "6) sesi aktif:"
  curl -s -b "$JAR" -c "$JAR" -w "\n   HTTP %{http_code}\n" "$BASE/api/auth/session"
  echo "7) panggilan terautentikasi (status persetujuan privasi):"
  curl -s -b "$JAR" -o /dev/null -w "   HTTP %{http_code}\n" "$BASE/api/healty/privacy/consent"
  echo "8) logout lalu sesi harus tidak aktif:"
  curl -s -b "$JAR" -c "$JAR" -o /dev/null -w "   HTTP %{http_code}\n" -X POST "${H[@]}" "$BASE/api/auth/logout"
  curl -s -b "$JAR" -w "\n   HTTP %{http_code}\n" "$BASE/api/auth/session"
else
  echo "5-8) dilewati: set TEST_EMAIL dan TEST_PASSWORD untuk uji login sungguhan."
fi
