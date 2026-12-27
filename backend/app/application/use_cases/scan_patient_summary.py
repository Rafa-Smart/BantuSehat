"""Susun ringkasan hasil scan untuk pasien awam: jawaban AI bila tersedia, aturan sistem bila tidak."""

import asyncio
import logging
from typing import Any, Callable, Optional

logger = logging.getLogger(__name__)

AI_SUMMARY_TIMEOUT_SECONDS = 25.0

_ai_provider: Optional[Callable[[], Any]] = None


def register_summary_ai(provider: Optional[Callable[[], Any]]) -> None:
    """Dipasang oleh composition root: fungsi yang mengembalikan layanan AI klinis (atau None)."""
    global _ai_provider
    _ai_provider = provider


def _current_ai() -> Optional[Any]:
    return _ai_provider() if _ai_provider else None


async def compose_patient_summary(kind: str, facts: dict, fallback: dict, ai_service: Optional[Any] = None) -> dict:
    """Minta AI menjelaskan hasil; bila gagal, pakai ringkasan aturan yang bahasanya tetap awam.

    Tingkat (level) tidak boleh lebih rendah dari penilaian sistem pada ``fallback``.
    """
    ai_service = ai_service or _current_ai()
    if ai_service is None:
        return fallback
    try:
        summary = await asyncio.wait_for(
            asyncio.to_thread(ai_service.generate_scan_summary, kind, facts),
            timeout=AI_SUMMARY_TIMEOUT_SECONDS,
        )
    except Exception as exc:  # AI opsional: kegagalan apa pun tidak boleh menggagalkan scan.
        logger.info("Ringkasan AI scan %s tidak tersedia (%s); memakai ringkasan sistem.", kind, type(exc).__name__)
        return fallback
    order = ("tenang", "perhatian", "segera")
    if order.index(summary["level"]) < order.index(fallback["level"]):
        summary["level"] = fallback["level"]
    return summary
