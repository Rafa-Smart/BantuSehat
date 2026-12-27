"""Menyimpan foto sumber lembar lab (bila berkas berupa gambar) agar bisa dilihat di catatan SOAP.

Penyimpanan dipasang saat server start (``register_lab_image_storage``), bukan saat impor, sehingga
tes tidak pernah menyentuh penyimpanan sungguhan. Kegagalan di sini tidak boleh menggagalkan hasil lab.
"""

import asyncio
import logging
from typing import Callable, Optional
from uuid import uuid4

from app.domain.repositories.base_medical_scan_storage import BaseMedicalScanStorage

logger = logging.getLogger(__name__)
_provider: Optional[Callable[[], BaseMedicalScanStorage]] = None
_to_jpeg: Optional[Callable[[str], Optional[bytes]]] = None


def register_lab_image_storage(
    provider: Optional[Callable[[], BaseMedicalScanStorage]],
    to_jpeg: Optional[Callable[[str], Optional[bytes]]] = None,
) -> None:
    """``to_jpeg(path)`` mengubah gambar menjadi JPEG bersih (None bila bukan gambar)."""
    global _provider, _to_jpeg
    _provider, _to_jpeg = provider, to_jpeg


async def store_lab_source_image(user_id: str, file_path: Optional[str]) -> Optional[str]:
    """Path objek privat foto lab, atau None bila tidak ada foto/penyimpanan."""
    if _provider is None or _to_jpeg is None or not file_path:
        return None
    data = await asyncio.to_thread(_to_jpeg, file_path)
    if not data:
        return None
    try:
        path, _ = await _provider().store_scan(
            user_id=user_id, scan_id=str(uuid4()), scan_kind="lab", original_image=data
        )
        return path
    except Exception as exc:
        logger.warning("Foto sumber lab tidak tersimpan (%s).", type(exc).__name__)
        return None
