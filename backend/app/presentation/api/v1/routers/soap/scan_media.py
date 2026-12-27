"""Menyertakan foto scan (URL bertanda tangan berumur pendek) pada hasil pemeriksaan di respons SOAP."""

import logging
from typing import Any

from app.composition.core import get_medical_scan_storage
from app.presentation.api.v1.schemas.soap_schemas import SoapPreviewResponse

logger = logging.getLogger(__name__)
_EXPIRES_SECONDS = 1800


async def attach_scan_images(
    response: SoapPreviewResponse, owner_id: str
) -> SoapPreviewResponse:
    """Ganti ``image_path`` internal dengan ``image_url``; path mentah tidak pernah keluar ke klien."""
    storage = get_medical_scan_storage()
    structured = response.objective.get("structured") or []
    rebuilt: list[dict[str, Any]] = []
    for entry in structured:
        item = dict(entry)
        path = item.pop("image_path", None)
        if isinstance(path, str) and path:
            try:
                item["image_url"] = await storage.create_download_url(
                    user_id=owner_id, path=path, expires_seconds=_EXPIRES_SECONDS
                )
            except Exception as exc:  # foto hilang tidak boleh menggagalkan catatan
                logger.warning("Foto scan SOAP tidak dapat ditautkan (%s).", type(exc).__name__)
        rebuilt.append(item)
    if structured:
        response.objective["structured"] = rebuilt
    return response
