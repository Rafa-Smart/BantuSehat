"""Memuat konteks profil untuk chat hanya bila pengguna memilih menyertakannya."""

from __future__ import annotations

import logging
from typing import Any, Optional, Tuple

from app.domain.services.chat_profile_context import ChatProfileContext, build_chat_profile_context

logger = logging.getLogger(__name__)

PROFILE_SKIPPED = "skipped"
PROFILE_UNAVAILABLE = "unavailable"
PROFILE_EMPTY = "empty"
PROFILE_USED = "used"


async def load_chat_profile_context(
    profile_repository: Optional[Any],
    user_id: str,
    include_profile: bool,
) -> Tuple[Optional[ChatProfileContext], str]:
    """Kembalikan (konteks, status). Kegagalan profil tidak menggagalkan chat."""
    if not include_profile:
        return None, PROFILE_SKIPPED
    if profile_repository is None:
        return None, PROFILE_UNAVAILABLE
    try:
        profile = await profile_repository.get_medical_profile(user_id)
    except Exception as exc:  # noqa: BLE001 - profil pelengkap, bukan syarat chat
        logger.warning("Profil medis tidak dapat dimuat untuk chat (%s).", type(exc).__name__)
        return None, PROFILE_UNAVAILABLE
    context = build_chat_profile_context(profile)
    if not context.text and not context.known_keys:
        return None, PROFILE_EMPTY
    return context, PROFILE_USED
