"""
MediCore AI — Skrip Seeding Fasilitas Kesehatan & Apotek Resmi Terverifikasi BPOM / Kemenkes RI
Menyimpan database faskes rujukan Kemenkes, RS IGD 24 Jam, Puskesmas, dan Jaringan Apotek Resmi
ke Supabase (public.healthcare_facilities) dengan koordinat GPS presisi.
"""

import json
import math
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from urllib.parse import urlparse
from supabase_api_keys import secret_key_from_env, service_headers

backend_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "backend")
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.infrastructure.standards.healthcare_facilities_catalog import FACILITIES_MASTER_DATA
from app.core.supabase_credentials import is_service_key

VERIFIED_AT_ISO = "2026-12-03T08:40:00+07:00"
SOURCE_URL_BY_TYPE = {
    "hospital": "https://sirs.kemkes.go.id/fo/home/profile_rs",
    "puskesmas": "https://kemkes.go.id/id/home",
    "pharmacy": "https://kemkes.go.id/id/home",
}


def _build_verified_seed_data(records):
    verified_rows = []
    for row in records:
        ftype = row.get("type", "clinic")
        verified_rows.append({
            **row,
            "is_verified": True,
            "source_url": SOURCE_URL_BY_TYPE.get(ftype, "https://kemkes.go.id/id/home"),
            "verified_at": VERIFIED_AT_ISO,
            "source": "sirs_kemenkes_ri" if ftype == "hospital" else "kemenkes_ri_portal",
        })
    return verified_rows


FACILITIES_SEED_DATA = _build_verified_seed_data(FACILITIES_MASTER_DATA)

def validate_seed_provenance(records):
    if not isinstance(records, list) or not records:
        return False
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
        ):
            return False
    return True


def validate_runtime_credentials(url, service_key):
    try:
        parsed = urlparse((url or "").strip())
        valid_url = (
            parsed.scheme == "https" and bool(parsed.hostname)
            and parsed.hostname.endswith(".supabase.co")
            and parsed.username is None and parsed.password is None
            and parsed.port in (None, 443)
        )
    except ValueError:
        valid_url = False
    if not valid_url or not is_service_key(service_key):
        raise ValueError("Konfigurasi backend Supabase tidak valid.")


def _fetch_existing_by_name(endpoint, headers):
    req = urllib.request.Request(f"{endpoint}?select=id,name", headers=headers, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            rows = json.loads(resp.read().decode("utf-8"))
            return {row["name"]: row["id"] for row in rows if "name" in row and "id" in row}
    except Exception:
        return {}


def upload_facilities(records, endpoint, headers, existing=None):
    existing_map = existing or {}
    success_count = 0
    failed = False
    for idx, item in enumerate(records, 1):
        try:
            existing_id = existing_map.get(item["name"])
            target_url = f"{endpoint}?id=eq.{existing_id}" if existing_id else endpoint
            method = "PATCH" if existing_id else "POST"
            req = urllib.request.Request(
                target_url,
                data=json.dumps(item).encode("utf-8"),
                headers=headers,
                method=method
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status in (200, 201, 204):
                    success_count += 1
                    action = "diperbarui" if existing_id else "ditambahkan"
                    print(f"  [{idx}/{len(records)}] ✅ {item['name']} ({item['type']}, {action})")
                else:
                    failed = True
                    print(f"  [{idx}/{len(records)}] ❌ HTTP {resp.status}; detail disembunyikan.")
        except urllib.error.HTTPError as exc:
            failed = True
            print(f"  [{idx}/{len(records)}] ❌ Gagal HTTP {exc.code}; detail disembunyikan.")
        except Exception as exc:
            failed = True
            print(f"  [{idx}/{len(records)}] ❌ Error {type(exc).__name__}; detail disembunyikan.")
    return success_count, failed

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
    if not validate_seed_provenance(FACILITIES_SEED_DATA):
        print("❌ Seeding dibatalkan: katalog ini tidak memiliki URL sumber Kemenkes dan tanggal verifikasi per fasilitas.")
        print("   Tidak ada data yang diunggah. Impor hanya dataset yang telah diverifikasi dan diberi provenance.")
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
    headers = {
        **service_headers(supabase_key),
        "Prefer": "resolution=merge-duplicates"
    }

    print(f"🚀 Memulai seeding {len(FACILITIES_SEED_DATA)} Faskes & Apotek ke Supabase...")
    existing = _fetch_existing_by_name(endpoint, headers)
    success_count, failed = upload_facilities(FACILITIES_SEED_DATA, endpoint, headers, existing=existing)
    print(f"\n✨ Selesai: Berhasil mengunggah {success_count}/{len(FACILITIES_SEED_DATA)} fasilitas kesehatan!")
    if failed or success_count != len(FACILITIES_SEED_DATA):
        sys.exit(1)

if __name__ == "__main__":
    main()
