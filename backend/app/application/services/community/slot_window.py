"""Batas waktu pembuatan jadwal dokter. Murni, tanpa I/O, agar mudah diuji."""
from __future__ import annotations

from datetime import datetime, timedelta

from .constants import CommunityError

SLOT_MIN_LEAD = timedelta(minutes=5)
SLOT_MAX_AHEAD = timedelta(days=60)
SLOT_WINDOW_MESSAGE = "Jadwal harus minimal 5 menit dan maksimal 60 hari dari sekarang."


def validate_slot_window(first_start: datetime, last_start: datetime, now: datetime) -> None:
    """Semua awal jadwal harus jatuh di antara [now + 5 menit] dan [now + 60 hari]."""
    if first_start < now + SLOT_MIN_LEAD or last_start > now + SLOT_MAX_AHEAD:
        raise CommunityError(SLOT_WINDOW_MESSAGE)
