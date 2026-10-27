"""
MediCore AI — Skrip Seeding Fasilitas Kesehatan & Apotek Resmi Terverifikasi BPOM / Kemenkes RI
Menyimpan database faskes rujukan Kemenkes, RS IGD 24 Jam, Puskesmas, dan Jaringan Apotek Resmi
ke Supabase (public.healthcare_facilities) dengan koordinat GPS presisi.
"""

import json
import os
import sys
import urllib.error
import urllib.request

backend_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "backend")
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.infrastructure.standards.healthcare_facilities_catalog import FACILITIES_MASTER_DATA

FACILITIES_SEED_DATA = FACILITIES_MASTER_DATA

def load_env():
    env_vars = {}
    env_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
    if not os.path.exists(env_path):
        print("⚠️ File .env tidak ditemukan!")
        return env_vars
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, val = line.split("=", 1)
                env_vars[key.strip()] = val.strip()
    return env_vars

def main():
    env = load_env()
    supabase_url = env.get("SUPABASE_URL")
    supabase_key = env.get("SUPABASE_SERVICE_ROLE_KEY") or env.get("SUPABASE_ANON_KEY")

    if not supabase_url or not supabase_key:
        print("❌ Kredensial SUPABASE_URL / SUPABASE_KEY tidak ditemukan di .env!")
        print("💡 Data tetap tersedia sebagai in-memory master dataset.")
        return

    endpoint = f"{supabase_url.rstrip('/')}/rest/v1/healthcare_facilities"
    headers = {
        "Content-Type": "application/json",
        "apikey": supabase_key,
        "Authorization": f"Bearer {supabase_key}",
        "Prefer": "resolution=merge-duplicates"
    }

    print(f"🚀 Memulai seeding {len(FACILITIES_SEED_DATA)} Faskes & Apotek ke Supabase...")
    success_count = 0
    for idx, item in enumerate(FACILITIES_SEED_DATA, 1):
        try:
            req = urllib.request.Request(
                endpoint,
                data=json.dumps(item).encode("utf-8"),
                headers=headers,
                method="POST"
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status in (200, 201):
                    success_count += 1
                    print(f"  [{idx}/{len(FACILITIES_SEED_DATA)}] ✅ {item['name']} ({item['type']})")
                else:
                    print(f"  [{idx}/{len(FACILITIES_SEED_DATA)}] ⚠️ HTTP {resp.status}: {item['name']}")
        except urllib.error.HTTPError as e:
            err_msg = e.read().decode('utf-8')
            print(f"  [{idx}/{len(FACILITIES_SEED_DATA)}] ❌ Gagal HTTP {e.code}: {item['name']} -> {err_msg}")
        except Exception as e:
            print(f"  [{idx}/{len(FACILITIES_SEED_DATA)}] ❌ Error: {item['name']} -> {str(e)}")

    print(f"\n✨ Selesai: Berhasil mengunggah {success_count}/{len(FACILITIES_SEED_DATA)} fasilitas kesehatan!")

if __name__ == "__main__":
    main()
