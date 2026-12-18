"""Batas panjang teks konteks SOAP agar prompt chat tetap terkendali."""

from typing import Optional

SOAP_CONTEXT_LIMIT = 12_000
MERGED_CONTEXT_LIMIT = 16_000
ENTRY_NARRATIVE_LIMIT = 800


def clip(text: Optional[str], limit: int) -> str:
    value = (text or "").strip()
    return value if len(value) <= limit else f"{value[: limit - 1].rstrip()}…"
