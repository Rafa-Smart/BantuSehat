"""Pengirim pengingat Telegram yang berjalan di dalam backend, tiap menit.

Cron GitHub Actions ``*/5`` terbukti hanya jalan beberapa jam sekali, sehingga pengingat terlambat atau
terlewat. Pengirim ini memanggil use case yang sama dengan endpoint cron; pengiriman tetap idempoten
(satu pesan per jadwal dan fase), jadi cron eksternal yang tumpang tindih tidak menggandakan pesan.
"""

from __future__ import annotations

import asyncio
import logging

from app.application.use_cases.telegram.telegram_reminder_dispatch import DEFAULT_DISPATCH_WINDOW_MINUTES

logger = logging.getLogger("healty.reminder_scheduler")
INTERVAL_SECONDS = 60


async def run_reminder_scheduler(interval_seconds: int = INTERVAL_SECONDS) -> None:
    """Loop tanpa akhir sampai dibatalkan; galat satu putaran tidak menghentikan putaran berikutnya."""
    from app.presentation.dependencies import get_telegram_notifications_use_case

    while True:
        try:
            result = await get_telegram_notifications_use_case().dispatch_due_reminders(
                window_minutes=DEFAULT_DISPATCH_WINDOW_MINUTES
            )
            if result.get("sent") or result.get("failed"):
                logger.info("Pengingat Telegram: terkirim=%s gagal=%s", result.get("sent"), result.get("failed"))
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # satu putaran gagal tidak boleh mematikan pengirim
            logger.warning("Putaran pengingat Telegram gagal: %s", type(exc).__name__)
        await asyncio.sleep(interval_seconds)
