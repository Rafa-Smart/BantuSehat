"""Kode internal bergaya variabel (mis. ``tmt_b``) diubah menjadi teks yang terbaca pasien.

Hanya nilai teks yang ditampilkan yang diubah; kunci data dan penanda yang dipakai klien untuk
logika (jenis sumber, tingkat risiko, status) dibiarkan apa adanya.
"""

import re
from typing import Any

_KNOWN = {
    "tmt_a": "Trail Making Test A",
    "tmt_b": "Trail Making Test B",
    "no_indication": "tidak ada indikasi",
    "invalid_control": "kontrol tidak valid",
}
_CODE = re.compile(r"(?<![\w/:.@#=%-])[a-z][a-z0-9]*(?:_[a-z0-9]+)+(?![\w/:@%-])")
# Penanda yang dibaca program klien: nilainya tidak boleh berubah.
_KEEP_KEYS = frozenset({
    "source_type", "source_kind", "source", "kind", "type", "status", "ai_status", "risk_level",
    "triage_urgency", "evidence_refs", "sources", "image_path", "image_url", "entry_id", "record_id",
    "group", "key", "code", "id", "task_key",
})


def humanize_codes(text: str) -> str:
    stripped = text.strip()
    if _CODE.fullmatch(stripped):
        words = _KNOWN.get(stripped, stripped.replace("_", " "))
        return words[:1].upper() + words[1:]
    return _CODE.sub(lambda m: _KNOWN.get(m.group(0), m.group(0).replace("_", " ")), text)


def humanize_value(value: Any) -> Any:
    """Salinan ``value`` dengan semua teks tampilan yang mengandung kode dibuat terbaca."""
    if isinstance(value, str):
        return humanize_codes(value)
    if isinstance(value, list):
        return [humanize_value(item) for item in value]
    if isinstance(value, dict):
        return {k: (v if k in _KEEP_KEYS else humanize_value(v)) for k, v in value.items()}
    return value
