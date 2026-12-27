"""Pencarian path foto scan dari rekaman sumber (untuk catatan SOAP lama yang belum menyimpan path foto)."""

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
    found: dict[tuple[str, str], Optional[str]] = {}
    filled: list[dict[str, Any]] = []
    for entry in structured:
        kind, stamp = entry.get("source_type"), entry.get("captured_at")
        if entry.get("image_path") or kind not in _IMAGE_SOURCES or not stamp:
            filled.append(entry)
            continue
        key = (str(kind), str(stamp))
        if key not in found:
            table, column = _IMAGE_SOURCES[kind]
            try:
                rows = await read_rows(get_supabase_client(), table, {
                    "user_id": f"eq.{owner_id}", "created_at": f"eq.{stamp}",
                    "select": column, "limit": "1",
                })
                found[key] = rows[0].get(column) if rows else None
            except Exception:  # pencarian tambahan tidak boleh menggagalkan catatan
                found[key] = None
        path = found[key]
        filled.append({**entry, "image_path": path} if path else entry)
    return filled
