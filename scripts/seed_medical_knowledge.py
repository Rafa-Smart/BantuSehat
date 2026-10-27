"""
MediCore AI — Skrip Seeding Korpus Pengetahuan Medis (KMK 1186/2022)
Mengunggah chunk panduan praktik klinis faskes primer Kemenkes ke Supabase:
- SHA-256 content_hash untuk mencegah chunk duplikat
- 768-dim vector embedding via Gemini gemini-embedding-001 (outputDimensionality: 768)
- Mendukung Hybrid Search (FTS + Vector RRF)
"""

import hashlib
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

def compute_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()

def get_gemini_embedding(text: str, api_key: str):
    """Menghasilkan vektor embedding 768 dimensi via Gemini gemini-embedding-001."""
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key={api_key}"
    payload = {
        "content": {
            "parts": [{"text": text}]
        },
        "outputDimensionality": 768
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
    endpoint = f"{url.rstrip('/')}/rest/v1/medical_knowledge"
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
    print("🏥 MEDICORE AI — SEEDING PENGETAHUAN MEDIS KMK 1186/2022")
    print("=" * 60)

    env = load_env()
    sb_url = env.get("SUPABASE_URL")
    sb_key = env.get("SUPABASE_SERVICE_ROLE_KEY")
    gemini_key = env.get("GEMINI_API_KEY")

    json_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "seed_medical_knowledge.json")
    if not os.path.exists(json_path):
        print(f"❌ File {json_path} tidak ditemukan!")
        sys.exit(1)

    with open(json_path, "r", encoding="utf-8") as f:
        chunks = json.load(f)

    print(f"📂 Ditemukan {len(chunks)} chunk pengetahuan klinis resmi KMK 1186/2022.")

    prepared_records = []
    print("\n⚡ [1/2] Menghasilkan Vektor Embedding Gemini (768 Dimensi)...")
    for idx, item in enumerate(chunks, start=1):
        # Format teks representatif untuk pencarian semantik
        embed_text = f"Penyakit: {item['disease_name']} ({item['icd_10_code']}). Kategori: {item['topic_category']}. Isi Panduan: {item['content_chunk']}"
        h = compute_hash(item["content_chunk"])
        
        print(f"   ({idx}/{len(chunks)}) Embedding: {item['disease_name']} [{item['topic_category']}]...", end="", flush=True)
        vec = get_gemini_embedding(embed_text, gemini_key)
        if vec and len(vec) == 768:
            print(" [OK: 768 dim]")
        else:
            print(f" [GAGAL: len={len(vec)}]")
            sys.exit(1)

        record = {
            "disease_name": item["disease_name"],
            "icd_10_code": item["icd_10_code"],
            "topic_category": item["topic_category"],
            "content_chunk": item["content_chunk"],
            "source_title": item["source_title"],
            "source_chapter": item["source_chapter"],
            "page_number": item["page_number"],
            "source_url": item.get("source_url", ""),
            "license": "Pemerintah RI / Public Domain",
            "content_hash": h,
            "embedding": vec
        }
        prepared_records.append(record)
        time.sleep(0.5)

    print("\n🚀 [2/2] Mengirim Data ke Supabase (REST API)...")
    batch_size = 5
    for i in range(0, len(prepared_records), batch_size):
        batch = prepared_records[i:i + batch_size]
        ok, status_code, err = upsert_to_supabase(batch, sb_url, sb_key)
        if ok:
            print(f"   ✅ Batch {i // batch_size + 1} ({len(batch)} chunks) berhasil di-upsert (HTTP {status_code})")
        else:
            print(f"   ❌ Gagal upsert batch {i // batch_size + 1}: HTTP {status_code} - {err}")
            sys.exit(1)

    print("\n🎉 SEEDING PENGETAHUAN MEDIS KMK 1186 SELESAI & 100% SUKSES!")

if __name__ == "__main__":
    main()
