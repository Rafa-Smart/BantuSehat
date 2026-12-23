"""
Seed direktori fasilitas kesehatan dari data/seed_healthcare_facilities.json ke Supabase.

File data dihasilkan oleh scripts/fetch_sirs_hospitals.py dari RS Online (SIRS) Kemenkes RI;
setiap baris menunjuk halaman profil resmi rumah sakit. Seeder ini membuat tabel
public.healthcare_facilities sama persis dengan file: upsert per source_url, lalu
menghapus baris yang tidak ada di file (data manual/legacy tanpa provenance).
"""

import json
import math
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse
from supabase_api_keys import secret_key_from_env, service_headers

backend_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "backend")
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.core.supabase_credentials import is_allowed_supabase_target, is_service_key

DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "seed_healthcare_facilities.json"
BATCH_SIZE = 500
DELETE_BATCH_SIZE = 100


def load_dataset(path: Path = DATA_PATH) -> list:
    return json.loads(path.read_text(encoding="utf-8"))


def validate_seed_provenance(records):
    if not isinstance(records, list) or not records:
        return False
    seen_urls = set()
    for row in records:
        if not isinstance(row, dict) or row.get("is_verified") is not True:
            return False
        try:
            source = urlparse(str(row.get("source_url", "")))
            host = (source.hostname or "").lower()
            port = source.port
            verified = datetime.fromisoformat(str(row.get("verified_at", "")).replace("Z", "+00:00"))
            if verified.tzinfo is None:
                verified = verified.replace(tzinfo=timezone.utc)
            age_days = (datetime.now(timezone.utc) - verified.astimezone(timezone.utc)).days
            latitude, longitude = row.get("latitude"), row.get("longitude")
            valid_coordinates = (
                isinstance(latitude, (int, float)) and not isinstance(latitude, bool)
                and isinstance(longitude, (int, float)) and not isinstance(longitude, bool)
                and math.isfinite(float(latitude)) and math.isfinite(float(longitude))
                and -90 <= latitude <= 90 and -180 <= longitude <= 180
            )
        except (TypeError, ValueError, OverflowError):
            return False
        if (
            source.scheme != "https" or source.username is not None or source.password is not None
            or port not in (None, 443) or not source.path.strip("/")
            or not (host == "kemkes.go.id" or host.endswith(".kemkes.go.id"))
            or not 0 <= age_days <= 180
            or not isinstance(row.get("name"), str) or not row["name"].strip()
            or not isinstance(row.get("address"), str) or not row["address"].strip()
            or not isinstance(row.get("type"), str)
            or row["type"] not in {"hospital", "clinic", "puskesmas", "pharmacy"}
            or not valid_coordinates
            or row["source_url"] in seen_urls
        ):
            return False
        seen_urls.add(row["source_url"])
    return True


def validate_runtime_credentials(url, service_key):
    if not is_allowed_supabase_target(url, service_key) or not is_service_key(service_key):
        raise ValueError("Konfigurasi backend Supabase tidak valid.")


def _request(url, headers, method, body=None, timeout=60):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.status, resp.read()


def upload_facilities(records, endpoint, headers, batch_size=BATCH_SIZE):
    """Upsert per source_url dalam batch. Mengembalikan (jumlah sukses, ada_gagal)."""
    success_count, failed = 0, False
    upsert_headers = {**headers, "Prefer": "resolution=merge-duplicates,return=minimal"}
    for start in range(0, len(records), batch_size):
        batch = records[start:start + batch_size]
        label = f"[{start + 1}-{start + len(batch)}/{len(records)}]"
        try:
            status, _ = _request(f"{endpoint}?on_conflict=source_url", upsert_headers, "POST", batch)
            if status in (200, 201, 204):
                success_count += len(batch)
                print(f"  {label} ✅ di-upsert")
            else:
                failed = True
                print(f"  {label} ❌ HTTP {status}; detail disembunyikan.")
        except urllib.error.HTTPError as exc:
            failed = True
            print(f"  {label} ❌ Gagal HTTP {exc.code}; detail disembunyikan.")
        except Exception as exc:
            failed = True
            print(f"  {label} ❌ Error {type(exc).__name__}; detail disembunyikan.")
    return success_count, failed


def prune_unlisted(records, endpoint, headers):
    """Hapus baris yang source_url-nya tidak ada di dataset. Mengembalikan jumlah terhapus."""
    keep = {row["source_url"] for row in records}
    _, raw = _request(f"{endpoint}?select=id,source_url", headers, "GET")
    stale = [row["id"] for row in json.loads(raw) if row.get("source_url") not in keep]
    for start in range(0, len(stale), DELETE_BATCH_SIZE):
        ids = ",".join(stale[start:start + DELETE_BATCH_SIZE])
        _request(f"{endpoint}?id=in.({ids})", headers, "DELETE")
    return len(stale)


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
    records = load_dataset()
    if not validate_seed_provenance(records):
        print("❌ Seeding dibatalkan: dataset fasilitas tidak lolos gate provenance")
        print("   (URL kemkes spesifik & unik, verified_at ≤180 hari, koordinat valid).")
        print("   Perbarui dengan: python scripts/fetch_sirs_hospitals.py")
        sys.exit(2)
    env = load_env()
    supabase_url = env.get("SUPABASE_URL")
    supabase_key = secret_key_from_env(env)
    try:
        validate_runtime_credentials(supabase_url, supabase_key)
    except ValueError:
        print("❌ Seeding fasilitas dibatalkan: konfigurasi backend Supabase tidak valid.")
        sys.exit(2)

    endpoint = f"{supabase_url.rstrip('/')}/rest/v1/healthcare_facilities"
    headers = service_headers(supabase_key)
    print(f"🚀 Seeding {len(records)} fasilitas dari {DATA_PATH.name} ke Supabase...")
    success_count, failed = upload_facilities(records, endpoint, headers)
    if failed or success_count != len(records):
        print(f"❌ Hanya {success_count}/{len(records)} baris berhasil; pembersihan dilewati.")
        sys.exit(1)
    removed = prune_unlisted(records, endpoint, headers)
    print(f"\n✨ Selesai: {success_count} fasilitas tersinkron, {removed} baris di luar dataset dihapus.")


if __name__ == "__main__":
    main()
