#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> [1/4] Environment templates"
[ -f .env ] || cp .env.example .env
[ -f web/.env.local ] || cp web/.env.example web/.env.local

echo "==> [2/4] Backend Python virtualenv & dependencies"
if [ ! -d ".venv" ]; then
  python3 -m venv .venv
fi
.venv/bin/pip install --upgrade pip -q
.venv/bin/pip install -r backend/requirements.txt -q

echo "==> [3/4] Web dependencies"
if command -v npm >/dev/null 2>&1; then
  (cd web && npm ci)
else
  echo "WARNING: npm not found; skipping web setup."
fi

echo "==> [4/4] Mobile Flutter dependencies"
if command -v flutter >/dev/null 2>&1; then
  (cd mobile && flutter pub get)
else
  echo "WARNING: flutter not found; skipping mobile setup."
fi

echo "Setup selesai. Jalankan 'make test' untuk memverifikasi seluruh komponen."
