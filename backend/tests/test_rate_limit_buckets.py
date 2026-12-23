"""Bucket rate limit harus terdaftar di kode dan di database.

Jika router memakai bucket yang tidak ada di daftar putih, endpoint-nya selalu gagal
(repository menolak dengan ValueError, atau fungsi SQL menolak dengan errcode 22023).
Unit test biasa tidak menangkap ini karena rate limiter diganti fake.
"""

import re
from pathlib import Path

from app.infrastructure.database.supabase_patient_rate_limit_repository import (
    SupabasePatientRateLimitRepository,
)

BACKEND = Path(__file__).resolve().parents[1]
SCRIPTS = BACKEND.parent / "scripts"
FUNCTION = "function public.consume_patient_api_rate_limit"


def _latest_definition() -> Path:
    """Migrasi TERAKHIR (urutan migrations.txt) yang mendefinisikan fungsi: itulah yang berlaku
    di database yang dibangun dari nol. Menguji berkas tetap membiarkan migrasi sesudahnya
    menghapus bucket tanpa ketahuan."""
    names = [n.strip() for n in (SCRIPTS / "migrations.txt").read_text().splitlines()
             if n.strip() and not n.startswith("#")]
    defining = [n for n in names if FUNCTION in (SCRIPTS / n).read_text().lower()]
    assert defining, "Tidak ada migrasi yang mendefinisikan fungsi rate limit"
    return SCRIPTS / defining[-1]


MIGRATION = _latest_definition()
BUCKET_USE = re.compile(r'patient_rate_limit\(\s*"([a-z_]+)"')
QUOTED = re.compile(r"'([a-z_]+)'")


def _buckets_used_by_routers() -> dict[str, set[str]]:
    used: dict[str, set[str]] = {}
    for path in (BACKEND / "app").rglob("*.py"):
        for name in BUCKET_USE.findall(path.read_text()):
            used.setdefault(name, set()).add(str(path.relative_to(BACKEND)))
    return used


def test_every_router_bucket_is_allowed_in_python():
    allowed = SupabasePatientRateLimitRepository.ALLOWED_BUCKETS
    missing = {b: sorted(f) for b, f in _buckets_used_by_routers().items() if b not in allowed}
    assert missing == {}, f"Bucket dipakai router tetapi tidak ada di ALLOWED_BUCKETS: {missing}"


def _sql_lists() -> list[set[str]]:
    """Dua daftar putih dalam migrasi: constraint tabel dan pemeriksaan di fungsi."""
    text = MIGRATION.read_text()
    blocks = re.findall(r"in \((.*?)\)", text, flags=re.S)
    return [set(QUOTED.findall(block)) for block in blocks if "triage_evaluate" in block]


def test_latest_migration_matches_python_whitelist():
    lists = _sql_lists()
    assert len(lists) == 2, "Migrasi harus memuat daftar di constraint dan di fungsi"
    for bucket_list in lists:
        assert bucket_list == set(SupabasePatientRateLimitRepository.ALLOWED_BUCKETS)
