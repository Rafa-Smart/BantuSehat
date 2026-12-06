"""Migrate existing plaintext rows and rotate keys for profiles, soap_records, and doctor_soap_copies."""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.core.config import get_settings  # noqa: E402
from app.core.encryption import DataEncryptor  # noqa: E402
from app.infrastructure.database.supabase_client import SupabaseClient  # noqa: E402


async def migrate_all() -> dict[str, int]:
    settings = get_settings()
    encryptor = DataEncryptor.from_settings(settings)
    if not encryptor.is_configured:
        raise RuntimeError("DATA_ENCRYPTION_KEY atau DATA_ENCRYPTION_KEYS belum dikonfigurasi.")

    client = SupabaseClient()
    if not client.is_configured:
        raise RuntimeError("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi.")

    counts = {"profiles": 0, "soap_records": 0, "doctor_soap_copies": 0}
    active_prefix = f"enc:{encryptor.active_key_id}:"

    # 1. Migrate/rotate profiles
    profiles = await client.get(
        "profiles",
        {
            "select": "id,full_name,birth_date,gender,allergies,chronic_conditions,emergency_contact,encrypted_medical_profile",
            "limit": "1000",
        },
    )
    for row in profiles:
        uid = str(row["id"])
        token = row.get("encrypted_medical_profile")
        if token and str(token).startswith(active_prefix):
            continue
        if token:
            payload = encryptor.decrypt_json(token, aad=f"profile:{uid}")
        else:
            has_legacy = any([
                row.get("full_name"),
                row.get("birth_date"),
                row.get("gender"),
                row.get("allergies"),
                row.get("chronic_conditions"),
                row.get("emergency_contact"),
            ])
            if not has_legacy:
                continue
            payload = {
                "full_name": row.get("full_name") or "",
                "birth_date": row.get("birth_date"),
                "gender": row.get("gender"),
                "address": None,
                "phone": None,
                "emergency_contact": row.get("emergency_contact"),
                "allergies": row.get("allergies") or [],
                "chronic_conditions": row.get("chronic_conditions") or [],
                "regular_medications": [],
                "nik": None,
            }
        new_token = encryptor.encrypt_json(payload, aad=f"profile:{uid}")
        await client.patch(
            "profiles",
            {"id": f"eq.{uid}"},
            {
                "full_name": "",
                "birth_date": None,
                "gender": None,
                "allergies": [],
                "chronic_conditions": [],
                "emergency_contact": None,
                "encrypted_medical_profile": new_token,
            },
        )
        counts["profiles"] += 1

    # 2. Migrate/rotate soap_records
    soaps = await client.get("soap_records", {"select": "id,record_payload", "limit": "1000"})
    for row in soaps:
        rid = str(row["id"])
        payload = row.get("record_payload")
        if not isinstance(payload, dict):
            continue
        enc_token = payload.get("_encrypted")
        if enc_token and str(enc_token).startswith(active_prefix):
            continue
        plain = encryptor.decrypt_json(enc_token, aad=f"soap:{rid}") if enc_token else payload
        new_token = encryptor.encrypt_json(plain, aad=f"soap:{rid}")
        await client.patch("soap_records", {"id": f"eq.{rid}"}, {"record_payload": {"_encrypted": new_token}})
        counts["soap_records"] += 1

    # 3. Migrate/rotate doctor_soap_copies
    copies = await client.get("doctor_soap_copies", {"select": "id,doctor_id,source_record_id,snapshot", "limit": "1000"})
    for row in copies:
        cid = str(row["id"])
        did = str(row["doctor_id"])
        sid = str(row["source_record_id"])
        snap = row.get("snapshot")
        if not isinstance(snap, dict):
            continue
        enc_token = snap.get("_encrypted")
        if enc_token and str(enc_token).startswith(active_prefix):
            continue
        plain = encryptor.decrypt_json(enc_token, aad=f"doctor_copy:{did}:{sid}") if enc_token else snap
        new_token = encryptor.encrypt_json(plain, aad=f"doctor_copy:{did}:{sid}")
        await client.patch("doctor_soap_copies", {"id": f"eq.{cid}"}, {"snapshot": {"_encrypted": new_token}})
        counts["doctor_soap_copies"] += 1

    return counts


def main() -> int:
    counts = asyncio.run(migrate_all())
    print(f"Migrated/rotated: {counts}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
