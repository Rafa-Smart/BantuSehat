"""
MediCore AI — Skrip Verifikasi Koneksi (Pure Standard Library Python)
Memverifikasi:
1. Supabase REST Endpoint & Database Tables
2. Google AI Studio Gemini API Key
"""

import json
import os
import sys
import urllib.error
import urllib.request

def load_env():
    env_vars = {}
    env_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
    if not os.path.exists(env_path):
        print("❌ File .env tidak ditemukan!")
        sys.exit(1)
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, val = line.split("=", 1)
                env_vars[key.strip()] = val.strip()
    return env_vars

def check_supabase(url, service_key):
    print("\n🔍 [1/2] Menguji Koneksi ke Supabase...")
    # Cek endpoint REST Supabase untuk tabel medicines
    endpoint = f"{url.rstrip('/')}/rest/v1/medicines?select=id,generic_name&limit=1"
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json"
    }
    req = urllib.request.Request(endpoint, headers=headers, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            status = response.getcode()
            body = response.read().decode("utf-8")
            print(f"✅ Supabase Terhubung! HTTP Status: {status}")
            print(f"   Tabel 'medicines' aktif. Data awal: {body}")
            return True
    except urllib.error.HTTPError as e:
        error_body = e.read().decode("utf-8")
        print(f"⚠️ Supabase HTTP Error {e.code}: {error_body}")
        if e.code == 404 or "relation" in error_body or "does not exist" in error_body:
            print("   👉 CATATAN: Skrip SQL `scripts/setup_supabase_db.sql` sepertinya belum dijalankan di SQL Editor Supabase.")
        return False
    except Exception as e:
        print(f"❌ Gagal menghubungi Supabase: {e}")
        return False

def check_gemini(api_key):
    print("\n🔍 [2/2] Menguji Koneksi ke Google AI Studio (Gemini)...")
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models?key={api_key}"
    req = urllib.request.Request(endpoint, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            status = response.getcode()
            data = json.loads(response.read().decode("utf-8"))
            models = [m.get("name", "").replace("models/", "") for m in data.get("models", [])]
            print(f"✅ Google AI Studio Terhubung! HTTP Status: {status}")
            print(f"   Model tersedia ({len(models)} model):")
            sample_models = [m for m in models if "flash" in m or "embedding" in m][:5]
            for sm in sample_models:
                print(f"   - {sm}")
            return True
    except urllib.error.HTTPError as e:
        error_body = e.read().decode("utf-8")
        print(f"❌ Gemini API Key Error {e.code}: {error_body}")
        return False
    except Exception as e:
        print(f"❌ Gagal menghubungi Gemini API: {e}")
        return False

if __name__ == "__main__":
    env = load_env()
    sb_url = env.get("SUPABASE_URL")
    sb_key = env.get("SUPABASE_SERVICE_ROLE_KEY")
    gemini_key = env.get("GEMINI_API_KEY")

    sb_ok = check_supabase(sb_url, sb_key)
    gem_ok = check_gemini(gemini_key)

    print("\n" + "="*50)
    if sb_ok and gem_ok:
        print("🎉 SEMUA KONEKSI & KREDENSIAL 100% VALID DAN AKTIF!")
    else:
        print("ℹ️ Beberapa pengecekan memerlukan perhatian di atas.")
    print("="*50)
