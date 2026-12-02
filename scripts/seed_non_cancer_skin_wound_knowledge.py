"""Validate, embed, and upsert non-cancer skin/wound RAG chunks.

Dry-run is the default. Use --apply only after reviewing the manifest. Every
row is deliberately written as unreviewed; a qualified clinical reviewer must
approve exact rows before the production retrieval RPC can return them.
"""

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from rag_seed_contract import (
    compute_hash,
    is_valid_embedding,
    validate_knowledge_dataset,
    validate_runtime_credentials,
)
from supabase_api_keys import secret_key_from_env, service_headers

ROOT = Path(__file__).resolve().parents[1]
DATASET = ROOT / "data" / "seed_non_cancer_skin_wound_knowledge.json"
EMBEDDING_MODEL = "gemini-embedding-001"


def load_runtime_env() -> dict[str, str]:
    values = dict(os.environ)
    env_path = ROOT / ".env"
    if env_path.exists():
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            values.setdefault(key.strip(), value.strip())
    return values


def embed(text: str, api_key: str) -> list[float]:
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{EMBEDDING_MODEL}:embedContent"
    payload = {
        "content": {"parts": [{"text": text}]},
        "outputDimensionality": 768,
    }
    request = urllib.request.Request(
        endpoint,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        method="POST",
    )
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                raw_response = response.read()
                body = json.loads(raw_response.decode("utf-8"))
                values = body.get("embedding", {}).get("values", [])
                return values if isinstance(values, list) else []
        except urllib.error.HTTPError as exc:
            if exc.code not in {429, 500, 503} or attempt == 3:
                return []
        except Exception:
            if attempt == 3:
                return []
        time.sleep(2 * (attempt + 1))
    return []


def upsert_batch(records: list[dict], supabase_url: str, service_key: str) -> None:
    endpoint = f"{supabase_url.rstrip('/')}/rest/v1/medical_knowledge?on_conflict=content_hash"
    headers = {
        **service_headers(service_key),
        "Prefer": "resolution=merge-duplicates,return=minimal",
    }
    request = urllib.request.Request(
        endpoint,
        data=json.dumps(records).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=45) as response:
            if response.status not in {200, 201, 204}:
                raise RuntimeError("Supabase menolak batch RAG.")
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Supabase menolak batch RAG (HTTP {exc.code}).") from exc


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Generate embeddings and write unreviewed rows to Supabase.")
    parser.add_argument("--batch-size", type=int, default=5)
    args = parser.parse_args()

    chunks = json.loads(DATASET.read_text(encoding="utf-8"))
    validate_knowledge_dataset(chunks)
    if any(not isinstance(item.get("license"), str) or not item["license"].strip() for item in chunks):
        raise ValueError("Setiap chunk wajib memiliki catatan lisensi/provenance.")
    counts: dict[str, int] = {}
    for item in chunks:
        counts[item["topic_category"]] = counts.get(item["topic_category"], 0) + 1
    print(f"Dataset valid: {len(chunks)} chunk; topik={counts}")
    if not args.apply:
        print("Dry-run selesai. Gunakan --apply untuk menulis baris unreviewed ke Supabase.")
        return 0

    if args.batch_size < 1 or args.batch_size > 25:
        raise ValueError("--batch-size harus antara 1 dan 25.")
    env = load_runtime_env()
    supabase_url = env.get("SUPABASE_URL", "")
    service_key = secret_key_from_env(env)
    gemini_key = env.get("GEMINI_API_KEY", "")
    validate_runtime_credentials(supabase_url, service_key, gemini_key)

    prepared: list[dict] = []
    for index, item in enumerate(chunks, 1):
        embedding_text = (
            f"Topik: {item['topic_category']}. Kondisi: {item['disease_name']}. "
            f"Sumber: {item['source_title']}, {item['source_chapter']}. "
            f"Panduan: {item['content_chunk']}"
        )
        vector = embed(embedding_text, gemini_key)
        if not is_valid_embedding(vector):
            raise RuntimeError(f"Embedding tidak valid pada chunk {index}; proses dihentikan tanpa upsert parsial berikutnya.")
        prepared.append({
            **item,
            "content_hash": compute_hash(item["content_chunk"]),
            "embedding": vector,
            "embedding_model": EMBEDDING_MODEL,
            "clinical_review_status": "unreviewed",
            "clinical_reviewed_at": None,
            "clinical_reviewed_by": None,
            "clinical_review_notes": None,
        })
        print(f"[{index}/{len(chunks)}] embedding siap: {item['disease_name']}")
        time.sleep(0.35)

    for start in range(0, len(prepared), args.batch_size):
        batch = prepared[start:start + args.batch_size]
        upsert_batch(batch, supabase_url, service_key)
        print(f"Upsert batch {start // args.batch_size + 1}: {len(batch)} chunk")
    print(f"Selesai: {len(prepared)} chunk tersimpan sebagai unreviewed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
