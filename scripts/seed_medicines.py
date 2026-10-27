"""
MediCore AI — Skrip Seeding Katalog Obat Resmi (Hybrid FTS + Vector)
Memasukkan 45+ obat esensial primer Indonesia lengkap dengan:
- Klasifikasi BPOM (Bebas, Bebas Terbatas, Keras)
- Merk Dagang Terdaftar & Indikasi Resmi Fornas
- Vektor Embedding 768-dim dari Gemini text-embedding-004 untuk Semantic Search
"""

import json
import os
import sys
import time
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

def get_gemini_embedding(text: str, api_key: str):
    """Menghasilkan vektor embedding 768 dimensi via Gemini text-embedding-004."""
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key={api_key}"
    payload = {
        "model": "models/text-embedding-004",
        "content": {
            "parts": [{"text": text}]
        }
    }
    data_bytes = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        endpoint,
        data=data_bytes,
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                res_json = json.loads(resp.read().decode("utf-8"))
                return res_json.get("embedding", {}).get("values", [])
        except urllib.error.HTTPError as e:
            if e.code == 429:
                print(f"   [Rate Limit 429] Menunggu jeda 3 detik (Percobaan {attempt+1}/3)...")
                time.sleep(3)
            else:
                print(f"   [Error Gemini] {e.code}: {e.read().decode('utf-8')}")
                break
        except Exception as e:
            print(f"   [Exception] {e}")
            time.sleep(2)
    return []

def upsert_to_supabase(records: list, url: str, service_key: str):
    """Mengirim data batch ke REST endpoint Supabase."""
    endpoint = f"{url.rstrip('/')}/rest/v1/medicines"
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates"
    }
    data_bytes = json.dumps(records).encode("utf-8")
    req = urllib.request.Request(endpoint, data=data_bytes, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return True, resp.getcode(), ""
    except urllib.error.HTTPError as e:
        error_msg = e.read().decode("utf-8")
        return False, e.code, error_msg
    except Exception as e:
        return False, 500, str(e)

def main():
    print("=" * 60)
    print("🌿 MEDICORE AI — SEEDING KATALOG OBAT (HYBRID FTS + VECTOR)")
    print("=" * 60)

    env = load_env()
    sb_url = env.get("SUPABASE_URL")
    sb_key = env.get("SUPABASE_SERVICE_ROLE_KEY")
    gemini_key = env.get("GEMINI_API_KEY")

    json_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "seed_medicines.json")
    if not os.path.exists(json_path):
        print(f"❌ File {json_path} tidak ditemukan!")
        sys.exit(1)

    with open(json_path, "r", encoding="utf-8") as f:
        medicines = json.load(f)

    total = len(medicines)
    print(f"📦 Total data obat resmi yang dimuat: {total} obat.")
    print("🔄 Menghasilkan Vektor Embedding Gemini (768 dim) per obat...")

    processed_records = []
    has_embedding_column = True

    for i, med in enumerate(medicines, 1):
        # Format teks representasi semantik untuk pencarian ngobrol
        brand_str = ", ".join(med.get("brand_names", []))
        semantic_text = (
            f"Nama Obat: {med['generic_name']}. Merk: {brand_str}. "
            f"Golongan: {med['drug_class']}. Indikasi Klinis: {med['indication']}. "
            f"Dosis Standar: {med['standard_dosage']}. Peringatan: {med['warnings']}"
        )

        embedding = get_gemini_embedding(semantic_text, gemini_key)
        
        record = {
            "generic_name": med["generic_name"],
            "brand_names": med["brand_names"],
            "drug_class": med["drug_class"],
            "indication": med["indication"],
            "standard_dosage": med["standard_dosage"],
            "contraindications": med["contraindications"],
            "warnings": med["warnings"],
            "online_search_query": med["online_search_query"],
            "is_prescription_required": med["is_prescription_required"]
        }

        if embedding:
            record["embedding"] = embedding

        processed_records.append(record)
        print(f"   [{i}/{total}] ✅ {med['generic_name']} -> Vektor {len(embedding)} dim")
        # Jeda ringan untuk mencegah rate limit 15 RPM free tier
        time.sleep(0.5)

    print("\n🚀 Mengirim seluruh data ke database Supabase...")
    # Kirim dalam batch 10 record
    batch_size = 10
    success_count = 0

    for idx in range(0, len(processed_records), batch_size):
        batch = processed_records[idx:idx + batch_size]
        ok, code, err = upsert_to_supabase(batch, sb_url, sb_key)
        if ok:
            success_count += len(batch)
            print(f"   ✅ Berhasil simpan batch {idx+1}–{idx+len(batch)}.")
        else:
            print(f"   ⚠️ Gagal pada batch {idx+1}: HTTP {code} - {err}")
            if "embedding" in err and "does not exist" in err:
                print("   👉 Kolom 'embedding' belum dibuat di tabel medicines.")
                print("      Silakan jalankan `scripts/migration_medicines_hybrid_search.sql` di Supabase SQL Editor.")
                # Fallback simpan tanpa embedding
                for item in batch:
                    item.pop("embedding", None)
                ok2, code2, err2 = upsert_to_supabase(batch, sb_url, sb_key)
                if ok2:
                    success_count += len(batch)
                    print(f"   ✅ [Fallback] Berhasil disimpan tanpa kolom embedding.")

    print("\n" + "=" * 60)
    print(f"🎉 SEEDING SELESAI! {success_count}/{total} obat berhasil masuk ke Supabase.")
    print("=" * 60)

if __name__ == "__main__":
    main()
