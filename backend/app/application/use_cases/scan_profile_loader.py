"""Memuat konteks profil untuk scan hanya bila pengguna memilih untuk menyertakannya."""

from __future__ import annotations

import logging
from typing import Any, Optional

from app.domain.services.scan_profile_context import ScanProfileContext, build_scan_profile_context

logger = logging.getLogger(__name__)


async def load_scan_profile_context(
    profile_repository: Optional[Any],
    user_id: str,
    include_profile: bool,
) -> Optional[ScanProfileContext]:
    """Kembalikan konteks profil, atau None bila tidak diminta / tidak tersedia.

    Kegagalan membaca profil tidak menggagalkan scan; scan tetap berjalan tanpa profil.
    """
    if not include_profile or profile_repository is None:
        return None
    try:
        profile = await profile_repository.get_medical_profile(user_id)
    except Exception as exc:  # noqa: BLE001 - profil bersifat pelengkap, bukan syarat scan
        logger.warning("Profil medis tidak dapat dimuat untuk scan (%s); scan dilanjutkan tanpa profil.", type(exc).__name__)
        return None
    return build_scan_profile_context(profile)
