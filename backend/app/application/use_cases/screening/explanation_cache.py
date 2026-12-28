"""Cache penjelasan AI hasil wawancara agar halaman hasil dan catatan SOAP memakai teks yang sama.

Kunci = modul + jawaban, jadi tidak memuat identitas pasien. Hanya penjelasan buatan AI yang disimpan,
sehingga penjelasan cadangan (tanpa AI) tidak menghalangi percobaan AI berikutnya. Cache ada di memori
proses: bila layanan restart, penjelasan dibuat ulang.
"""

from __future__ import annotations

import hashlib
import json
import time
from collections import OrderedDict
from typing import Any, Dict, Optional

TTL_SECONDS = 12 * 3600
MAX_ENTRIES = 256

_entries: "OrderedDict[str, tuple[float, Dict[str, Any]]]" = OrderedDict()


def _key(module_id: Any, answers: Dict[str, Any]) -> str:
    raw = json.dumps({"m": str(module_id), "a": answers}, sort_keys=True, ensure_ascii=False, default=str)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def get_cached_summary(module_id: Any, answers: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    key = _key(module_id, answers)
    hit = _entries.get(key)
    if hit is None:
        return None
    stored_at, summary = hit
    if time.monotonic() - stored_at > TTL_SECONDS:
        _entries.pop(key, None)
        return None
    _entries.move_to_end(key)
    return summary


def store_summary(module_id: Any, answers: Dict[str, Any], summary: Dict[str, Any]) -> None:
    if summary.get("source") != "ai":
        return
    key = _key(module_id, answers)
    _entries[key] = (time.monotonic(), summary)
    _entries.move_to_end(key)
    while len(_entries) > MAX_ENTRIES:
        _entries.popitem(last=False)
