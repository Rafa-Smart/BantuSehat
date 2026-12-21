#!/usr/bin/env bash
set -e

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
  echo "  ./deploy/huggingface/push_to_hf.sh https://huggingface.co/spaces/rafa-smart-ai/healty-backend"
  echo "======================================================================"
  exit 1
fi

SPACE_URL="$1"
STAGING_DIR="/tmp/healty_hf_staging"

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
echo "----------------------------------------------------------------------"
echo "Silakan masukkan Hugging Face Access Token jika diminta password."
echo "(Token bisa dibuat di: https://huggingface.co/settings/tokens - Role: Write)"
echo "----------------------------------------------------------------------"
git push origin HEAD:main

echo ""
echo "✅ BERHASIL DI-PUSH KE HUGGING FACE SPACES!"
echo "Server Anda sedang aktif dengan Gradio SDK (CPU 2 vCPU, 16 GB RAM FREE)."
echo "Jangan lupa tambahkan Environment Secrets di menu Settings Space Anda:"
echo "  1. GEMINI_API_KEY"
echo "  2. SUPABASE_URL"
echo "  3. SUPABASE_PUBLISHABLE_KEY (legacy SUPABASE_ANON_KEY remains supported)"
echo "  4. SUPABASE_SECRET_KEY (legacy SUPABASE_SERVICE_ROLE_KEY remains supported)"
