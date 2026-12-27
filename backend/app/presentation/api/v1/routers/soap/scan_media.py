"""Menyertakan foto scan (URL bertanda tangan) pada hasil pemeriksaan di respons SOAP.

Masa tayang foto mengikuti pilihan pasien saat membuat QR (``photo_hours``): -1 tanpa batas selama QR
aktif, 0 tanpa foto, N jam sejak QR dibuat. Tautan foto diperbarui setiap halaman dibuka.
"""

import asyncio
import logging
from datetime import datetime, timezone
from typing import Any, Optional

from app.composition.core import get_medical_scan_storage
from app.composition.scan_image_lookup import fill_missing_scan_paths
from app.domain.services.soap_lab_group import group_lab_entries
from app.domain.services.soap_overview import build_overview
from app.presentation.api.v1.schemas.soap_schemas import SoapPreviewResponse

logger = logging.getLogger(__name__)
_URL_SECONDS = 3600  # batas penyimpanan: 60..3600 detik; tautan diperbarui tiap halaman dibuka


def _remaining_seconds(photo_hours: int, shared_at: Any) -> Optional[int]:
    """None = tanpa batas; <=0 = sudah lewat."""
    if photo_hours < 0:
        return None
    try:
        start = datetime.fromisoformat(str(shared_at).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return 0
    if start.tzinfo is None:
        start = start.replace(tzinfo=timezone.utc)
    return int(photo_hours * 3600 - (datetime.now(timezone.utc) - start).total_seconds())


async def _sign_structured(
    structured: list[dict[str, Any]], owner_id: str,
    share_options: Optional[dict[str, Any]], shared_at: Any,
) -> list[dict[str, Any]]:
    hours = (share_options or {}).get("photo_hours", -1)
    remaining = _remaining_seconds(hours, shared_at) if shared_at is not None or hours >= 0 else None
    allowed = remaining is None or remaining > 0
    ttl = _URL_SECONDS if remaining is None else max(60, min(remaining, _URL_SECONDS))
    storage = get_medical_scan_storage()
    structured = await fill_missing_scan_paths(structured, owner_id) if allowed else structured

    async def sign(entry: dict[str, Any]) -> dict[str, Any]:
        item = dict(entry)
        path = item.pop("image_path", None)
        if allowed and isinstance(path, str) and path:
            try:
                item["image_url"] = await storage.create_download_url(
                    user_id=owner_id, path=path, expires_seconds=ttl
                )
            except Exception as exc:  # foto hilang tidak boleh menggagalkan catatan
                logger.warning("Foto scan SOAP tidak dapat ditautkan (%s).", type(exc).__name__)
        return item

    return list(await asyncio.gather(*(sign(e) for e in group_lab_entries(structured))))


async def attach_scan_images(
    response: SoapPreviewResponse, owner_id: str,
    share_options: Optional[dict[str, Any]] = None, shared_at: Any = None,
) -> SoapPreviewResponse:
    """Ganti ``image_path`` internal dengan ``image_url``; path mentah tidak pernah keluar ke klien."""
    structured = response.objective.get("structured") or []
    if structured:
        signed = await _sign_structured(structured, owner_id, share_options, shared_at)
        response.objective["structured"] = signed
        response.objective["overview"] = build_overview(signed)
    return response


async def attach_snapshot_images(copies: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Salinan SOAP dokter: tautan foto dibuat dari snapshot yang tersimpan (mengikuti pilihan pasien)."""
    out: list[dict[str, Any]] = []
    for copy in copies:
        snap = copy.get("snapshot")
        objective = snap.get("objective") if isinstance(snap, dict) else None
        structured = objective.get("structured") if isinstance(objective, dict) else None
        if not structured or not snap.get("user_id"):
            out.append(copy)
            continue
        signed = await _sign_structured(
            structured, snap["user_id"], snap.get("share_options"), snap.get("snapshot_saved_at")
        )
        out.append({**copy, "snapshot": {**snap, "objective": {**objective, "structured": signed}}})
    return out
