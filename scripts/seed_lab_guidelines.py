"""
MediCore AI — Skrip Seeding Korpus Pengetahuan Interpretasi Lab Klinik Kemenkes RI
(Pedoman Interpretasi Data Klinik Kemenkes RI 2011 & KMK 1186/2022)
- Menghasilkan vektor 768 dimensi via Gemini gemini-embedding-001
- SHA-256 deduplication
- Batch upsert ke Supabase PostgreSQL medical_knowledge
"""

import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request
from supabase_api_keys import secret_key_from_env, service_headers
from rag_seed_contract import is_valid_embedding, validate_knowledge_dataset, validate_runtime_credentials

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
    endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent"
    payload = {
        "content": {"parts": [{"text": text}]},
        "outputDimensionality": 768
    }
    data_bytes = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        endpoint,
        data=data_bytes,
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        method="POST"
    )
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                res_json = json.loads(resp.read().decode("utf-8"))
                return res_json.get("embedding", {}).get("values", [])
        except urllib.error.HTTPError as e:
            if e.code == 429:
                print(f"   [Rate Limit 429] Jeda 3 detik (Percobaan {attempt+1}/3)...")
                time.sleep(3)
            else:
                print(f"   [Error Gemini] HTTP {e.code}; detail disembunyikan.")
                break
        except Exception as e:
            print(f"   [Exception] {type(e).__name__}; detail disembunyikan.")
            time.sleep(2)
    return []

def upsert_to_supabase(records: list, url: str, service_key: str):
    endpoint = f"{url.rstrip('/')}/rest/v1/medical_knowledge?on_conflict=content_hash"
    headers = {**service_headers(service_key), "Prefer": "resolution=merge-duplicates"}
    data_bytes = json.dumps(records).encode("utf-8")
    req = urllib.request.Request(endpoint, data=data_bytes, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            status_code = resp.getcode()
            return status_code in (200, 201, 204), status_code, ""
    except urllib.error.HTTPError as e:
        return False, e.code, "Detail provider disembunyikan."
    except Exception as e:
        return False, 500, f"Kegagalan {type(e).__name__}; detail disembunyikan."

def main():
    print("=" * 65)
    print("🔬 MEDICORE AI — SEEDING PEDOMAN INTERPRETASI LAB KLINIK KEMENKES")
    print("   (Pedoman Interpretasi Data Klinik Kemenkes RI 2011 & KMK 1186)")
    print("=" * 65)

    env = load_env()
    sb_url = env.get("SUPABASE_URL")
    sb_key = secret_key_from_env(env)
    gemini_key = env.get("GEMINI_API_KEY")

    json_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "seed_lab_clinical_guidelines.json")
    if not os.path.exists(json_path):
        print(f"❌ File {json_path} tidak ditemukan!")
        sys.exit(1)

    with open(json_path, "r", encoding="utf-8") as f:
        chunks = json.load(f)

    try:
        validate_knowledge_dataset(chunks)
        validate_runtime_credentials(sb_url, sb_key, gemini_key)
    except ValueError:
        print("❌ Seeding korpus dibatalkan: dataset atau kredensial tidak memenuhi kontrak.")
        sys.exit(2)

    print(f"📂 Ditemukan {len(chunks)} chunk pedoman interpretasi lab Kemenkes.")

    prepared_records = []
    print("\n⚡ [1/2] Menghasilkan Vektor Embedding Gemini (768 Dimensi)...")
    for idx, item in enumerate(chunks, start=1):
        embed_text = f"Pemeriksaan Laboratorium: {item['disease_name']} ({item['icd_10_code']}). Kategori: {item['topic_category']}. Sumber: {item['source_title']} ({item['source_chapter']}). Panduan Klinis: {item['content_chunk']}"
        h = compute_hash(item["content_chunk"])

        print(f"   ({idx}/{len(chunks)}) [{item['topic_category']}] {item['disease_name'][:40]}...", end="", flush=True)
        vec = get_gemini_embedding(embed_text, gemini_key)
        if is_valid_embedding(vec):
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
            "license": "Unverified; confirm source terms before use",
            "content_hash": h,
            "embedding": vec,
            "embedding_model": "gemini-embedding-001",
            "clinical_review_status": "unreviewed",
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

    print("\n🎉 Seeding Pedoman Interpretasi Lab Klinik Kemenkes RI SELESAI!")

if __name__ == "__main__":
    main()
