"""Pengirim pengingat Telegram yang berjalan di dalam backend, tepat di pergantian tiap menit.

Cron GitHub Actions ``*/5`` terbukti hanya jalan beberapa jam sekali, sehingga pengingat terlambat atau
terlewat. Pengirim ini memanggil use case yang sama dengan endpoint cron; pengiriman tetap idempoten
(satu pesan per jadwal dan fase), jadi cron eksternal yang tumpang tindih tidak menggandakan pesan.
"""

from __future__ import annotations

import asyncio
import logging
import time

from app.application.use_cases.telegram.telegram_reminder_dispatch import DEFAULT_DISPATCH_WINDOW_MINUTES

logger = logging.getLogger("healty.reminder_scheduler")
INTERVAL_SECONDS = 60
# Bangun sedikit setelah detik :00 agar jam tiap jadwal sudah masuk menit yang benar.
WAKE_OFFSET_SECONDS = 0.3
# Putaran rutin cukup melihat beberapa menit terakhir; sapuan penuh (30 menit) hanya sekali saat start
# untuk mengejar pengingat yang terlewat selama server mati.
STEADY_WINDOW_MINUTES = 3


def seconds_until_next_minute(now: float | None = None, interval: int = INTERVAL_SECONDS) -> float:
    """Detik sampai batas interval berikutnya (ditambah offset kecil), tidak pernah nol."""
    current = time.time() if now is None else now
    return interval - (current % interval) + WAKE_OFFSET_SECONDS


async def run_reminder_scheduler(interval_seconds: int = INTERVAL_SECONDS) -> None:
    """Loop tanpa akhir sampai dibatalkan; galat satu putaran tidak menghentikan putaran berikutnya."""
    from app.presentation.dependencies import get_telegram_notifications_use_case

    window = DEFAULT_DISPATCH_WINDOW_MINUTES  # sapuan awal: kejar yang terlewat
    while True:
        try:
            result = await get_telegram_notifications_use_case().dispatch_due_reminders(window_minutes=window)
            window = STEADY_WINDOW_MINUTES
            if result.get("sent") or result.get("failed"):
                logger.info("Pengingat Telegram: terkirim=%s gagal=%s", result.get("sent"), result.get("failed"))
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # satu putaran gagal tidak boleh mematikan pengirim
            logger.warning("Putaran pengingat Telegram gagal: %s", type(exc).__name__)
        await asyncio.sleep(seconds_until_next_minute(interval=interval_seconds))
