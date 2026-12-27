"""Pencarian path foto scan dari rekaman sumber (untuk catatan SOAP lama yang belum menyimpan path foto)."""

import asyncio
from typing import Any, Optional

from app.composition.core import get_supabase_client
from app.infrastructure.database.soap_rows import read_rows

_IMAGE_SOURCES = {
    "skin": ("skin_records", "image_path"),
    "wound": ("wound_records", "image_path"),
    "lab": ("lab_records", "source_image_path"),
}


async def fill_missing_scan_paths(structured: list[dict[str, Any]], owner_id: str) -> list[dict[str, Any]]:
    """Isi ``image_path`` yang kosong dari rekaman sumber milik pasien (cocok jenis + waktu rekam)."""
    def needs_lookup(entry: dict[str, Any]) -> bool:
        return not entry.get("image_path") and entry.get("source_type") in _IMAGE_SOURCES and bool(entry.get("captured_at"))

    async def find(key: tuple[str, str]) -> Optional[str]:
        table, column = _IMAGE_SOURCES[key[0]]
        try:
            rows = await read_rows(get_supabase_client(), table, {
                "user_id": f"eq.{owner_id}", "created_at": f"eq.{key[1]}",
                "select": column, "limit": "1",
            })
            return rows[0].get(column) if rows else None
        except Exception:  # pencarian tambahan tidak boleh menggagalkan catatan
            return None

    keys = sorted({(str(e["source_type"]), str(e["captured_at"])) for e in structured if needs_lookup(e)})
    found = dict(zip(keys, await asyncio.gather(*(find(k) for k in keys))))
    filled: list[dict[str, Any]] = []
    for entry in structured:
        path = found.get((str(entry.get("source_type")), str(entry.get("captured_at")))) if needs_lookup(entry) else None
        filled.append({**entry, "image_path": path} if path else entry)
    return filled
