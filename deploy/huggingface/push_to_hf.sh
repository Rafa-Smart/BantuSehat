#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=deploy/huggingface/hf_git_auth.sh
. "$SCRIPT_DIR/hf_git_auth.sh"

# ==============================================================================
# Script Otomatis Deploy Backend HEALTY ke Hugging Face Spaces (Gradio SDK)
# 100% GRATIS & Tidak Memerlukan Kartu Kredit
# ==============================================================================

if [ -z "$1" ]; then
  echo "======================================================================"
  echo "Panduan Penggunaan:"
  echo "  ./deploy/huggingface/push_to_hf.sh <URL_GIT_SPACE_ANDA>"
  echo ""
  echo "Contoh:"
  echo "  ./deploy/huggingface/push_to_hf.sh https://huggingface.co/spaces/<akun-anda>/<nama-space>"
  echo "Atau pakai ./bantusehat deploy backend (membuatkan Space milik Anda bila belum ada)."
  echo "======================================================================"
  exit 1
fi

SPACE_URL="$1"
STAGING_DIR="${TMPDIR:-/tmp}/healty_hf_staging"

echo "==> 1. Membersihkan staging directory: $STAGING_DIR"
rm -rf "$STAGING_DIR"
git clone --depth 1 "$SPACE_URL" "$STAGING_DIR"

echo "==> 2. Menyiapkan berkas deploy Gradio + FastAPI dan paket sistem OCR..."
cp deploy/huggingface/run.py "$STAGING_DIR/"
cp deploy/huggingface/Dockerfile "$STAGING_DIR/"
cp deploy/huggingface/requirements.txt "$STAGING_DIR/"
cp deploy/huggingface/packages.txt "$STAGING_DIR/"
cp deploy/huggingface/README.md "$STAGING_DIR/"
rm -rf "$STAGING_DIR/app"
# Kecualikan cache bytecode: __pycache__/*.pyc milik laptop tidak boleh ikut ke Space.
tar -C backend --exclude='__pycache__' --exclude='*.pyc' -cf - app | tar -C "$STAGING_DIR" -xf -

echo "==> 3. Membuat commit dari revisi Space yang aktif..."
cd "$STAGING_DIR"
git config user.name "Healty Deployer"
git config user.email "deploy@healty.internal"
git add -A
if git diff --cached --quiet; then
  echo "Space sudah sesuai dengan kode lokal. Tidak ada perubahan untuk diunggah."
  exit 0
fi
git commit -m "deploy: update MediCore AI HEALTY backend (Gradio + FastAPI)"

echo "==> 4. Mendorong commit tanpa menimpa perubahan lain di Space..."
echo ""
# Portabel ke bash 3.2 bawaan macOS (tanpa fitur bash 4).
HF_AUTH=()
while IFS= read -r line; do
  if [ -n "$line" ]; then HF_AUTH+=("$line"); fi
done < <(hf_git_auth_args)
if [ "${#HF_AUTH[@]}" -gt 0 ]; then
  echo "Memakai login CLI hf untuk autentikasi (token tidak ditampilkan)."
else
  echo "----------------------------------------------------------------------"
  echo "Silakan masukkan Hugging Face Access Token jika diminta password."
  echo "(Token bisa dibuat di: https://huggingface.co/settings/tokens - Role: Write)"
  echo "Atau login sekali: hf auth login"
  echo "----------------------------------------------------------------------"
fi
if [ "${#HF_AUTH[@]}" -gt 0 ]; then
  git "${HF_AUTH[@]}" push origin HEAD:main
else
  git push origin HEAD:main
fi

echo ""
echo "✅ BERHASIL DI-PUSH KE HUGGING FACE SPACES!"
echo "Server Anda sedang aktif dengan Gradio SDK (CPU 2 vCPU, 16 GB RAM FREE)."
echo "Pastikan Environment Secrets Space sudah lengkap (Settings → Variables and secrets)."
echo "Daftar lengkap, dan mana yang sudah ada di .env Anda: ./bantusehat setup prod"
echo "Setelah build selesai: ./bantusehat status --prod --wake"
