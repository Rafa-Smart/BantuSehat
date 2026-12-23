"""Keputusan review klinis chunk RAG yang tercatat di repo (data/clinical_review_decisions.json).

Aturan keselamatan:
- Default semua chunk `unreviewed`; hanya chunk yang `content_hash`-nya tercantum yang `approved`.
- Keputusan terikat pada hash isi chunk. Bila isi diubah, hash berubah dan chunk otomatis
  kembali `unreviewed` sampai ditinjau ulang.
- Seeder selalu menulis keempat kolom review pada setiap baris, sehingga menjalankan ulang
  seed tidak pernah mempertahankan persetujuan yang tidak tercatat di sini.
"""

import json
import re
from datetime import datetime
from functools import lru_cache
from pathlib import Path

DECISIONS_PATH = Path(__file__).resolve().parent.parent / "data" / "clinical_review_decisions.json"
_HASH = re.compile(r"^[0-9a-f]{64}$")


def validate_decisions(decisions) -> dict:
    """Pastikan setiap keputusan lengkap; kembalikan dict yang sama bila valid."""
    if not isinstance(decisions, dict):
        raise ValueError("Keputusan review harus berupa objek {content_hash: keputusan}")
    for content_hash, item in decisions.items():
        if not isinstance(content_hash, str) or not _HASH.fullmatch(content_hash):
            raise ValueError(f"content_hash tidak valid: {content_hash!r}")
        if not isinstance(item, dict) or item.get("status") != "approved":
            raise ValueError(f"{content_hash}: hanya status 'approved' yang boleh dicatat")
        reviewer = item.get("reviewed_by")
        if not isinstance(reviewer, str) or not reviewer.strip():
            raise ValueError(f"{content_hash}: reviewed_by wajib diisi")
        reviewed_at = item.get("reviewed_at")
        try:
            parsed = datetime.fromisoformat(reviewed_at)
        except (TypeError, ValueError):
            raise ValueError(f"{content_hash}: reviewed_at harus ISO 8601") from None
        if parsed.tzinfo is None:
            raise ValueError(f"{content_hash}: reviewed_at wajib memakai zona waktu")
        notes = item.get("notes")
        if notes is not None and not isinstance(notes, str):
            raise ValueError(f"{content_hash}: notes harus teks atau null")
    return decisions


def load_decisions(path: Path = DECISIONS_PATH) -> dict:
    try:
        raw = json.loads(Path(path).read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise ValueError(
            f"{path} tidak ditemukan; tanpa file ini persetujuan klinis tidak dapat dipulihkan"
        ) from None
    return validate_decisions(raw)


@lru_cache(maxsize=1)
def _default_decisions() -> dict:
    return load_decisions()


def review_fields(content_hash: str, decisions: dict | None = None) -> dict:
    """Empat kolom review untuk satu chunk; selalu lengkap agar upsert massal seragam."""
    decisions = _default_decisions() if decisions is None else decisions
    item = decisions.get(content_hash)
    if item is None:
        return {
            "clinical_review_status": "unreviewed",
            "clinical_reviewed_at": None,
            "clinical_reviewed_by": None,
            "clinical_review_notes": None,
        }
    return {
        "clinical_review_status": "approved",
        "clinical_reviewed_at": item["reviewed_at"],
        "clinical_reviewed_by": item["reviewed_by"],
        "clinical_review_notes": item.get("notes"),
    }
