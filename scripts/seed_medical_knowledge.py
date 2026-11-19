"""
MediCore AI — Skrip Seeding Korpus Pengetahuan Medis (KMK 1186/2022)
Mengunggah chunk panduan praktik klinis faskes primer Kemenkes ke Supabase:
- SHA-256 content_hash untuk mencegah chunk duplikat
- 768-dim vector embedding via Gemini gemini-embedding-001 (outputDimensionality: 768)
- Mendukung Hybrid Search (FTS + Vector RRF)
"""

import json
import math
import os
import sys
import time
import urllib.error
import urllib.request
from supabase_api_keys import secret_key_from_env, service_headers
from rag_seed_contract import compute_hash, is_valid_embedding, validate_knowledge_dataset, validate_runtime_credentials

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
    """Menghasilkan vektor embedding 768 dimensi via Gemini gemini-embedding-001."""
    endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent"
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
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        method="POST"
    )
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                res_json = json.loads(resp.read().decode("utf-8"))
                values = res_json.get("embedding", {}).get("values", [])
                if (
                    not isinstance(values, list) or len(values) != 768
                    or any(isinstance(value, bool) or not isinstance(value, (int, float))
                           or not math.isfinite(value) for value in values)
                ):
                    return []
                return values
        except urllib.error.HTTPError as e:
            if e.code == 429:
                print(f"   [Rate Limit 429] Menunggu jeda 3 detik (Percobaan {attempt+1}/3)...")
                time.sleep(3)
            else:
                print(f"   [Error Gemini] HTTP {e.code}; detail disembunyikan.")
                break
        except Exception as e:
            print(f"   [Exception] {type(e).__name__}; detail disembunyikan.")
            time.sleep(2)
    return []

def upsert_to_supabase(records: list, url: str, service_key: str):
    """Mengirim data batch ke REST endpoint Supabase."""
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


def upload_chunks(records, url, service_key, *, batch_size=5):
    if not records or batch_size < 1:
        raise ValueError("Batch RAG kosong atau ukuran batch tidak valid.")
    success_count = 0
    failed = False
    for index in range(0, len(records), batch_size):
        batch = records[index:index + batch_size]
        ok, status_code, _ = upsert_to_supabase(batch, url, service_key)
        if ok:
            success_count += len(batch)
            print(f"   ✅ Batch {index // batch_size + 1} ({len(batch)} chunks) berhasil di-upsert (HTTP {status_code})")
        else:
            failed = True
            print(f"   ❌ Gagal upsert batch {index // batch_size + 1}: HTTP {status_code}; detail disembunyikan.")
    return success_count, failed

def main():
    print("=" * 60)
    print("🏥 MEDICORE AI — SEEDING PENGETAHUAN MEDIS KMK 1186/2022")
    print("=" * 60)

    env = load_env()
    sb_url = env.get("SUPABASE_URL")
    sb_key = secret_key_from_env(env)
    gemini_key = env.get("GEMINI_API_KEY")

    json_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "seed_medical_knowledge.json")
    if not os.path.exists(json_path):
        print(f"❌ File {json_path} tidak ditemukan!")
        sys.exit(1)

    with open(json_path, "r", encoding="utf-8") as f:
        chunks = json.load(f)

    try:
        validate_knowledge_dataset(chunks)
        validate_runtime_credentials(sb_url, sb_key, gemini_key)
    except ValueError:
        print("❌ Seeding RAG dibatalkan: dataset atau kredensial tidak memenuhi kontrak.")
        sys.exit(2)

    print(f"📂 Ditemukan {len(chunks)} chunk kandidat RAG; semua akan tetap unreviewed.")

    prepared_records = []
    print("\n⚡ [1/2] Menghasilkan Vektor Embedding Gemini (768 Dimensi)...")
    for idx, item in enumerate(chunks, start=1):
        # Format teks representatif untuk pencarian semantik
        embed_text = f"Penyakit: {item['disease_name']} ({item['icd_10_code']}). Kategori: {item['topic_category']}. Isi Panduan: {item['content_chunk']}"
        h = compute_hash(item["content_chunk"])
        
        print(f"   ({idx}/{len(chunks)}) Embedding: {item['disease_name']} [{item['topic_category']}]...", end="", flush=True)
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
    success_count, failed = upload_chunks(prepared_records, sb_url, sb_key)

    print(f"\n{'❌' if failed else '✅'} HASIL IMPOR RAG: {success_count}/{len(prepared_records)} chunk tersimpan; status klinis tetap unreviewed.")
    if failed or success_count != len(prepared_records):
        sys.exit(1)

if __name__ == "__main__":
    main()
