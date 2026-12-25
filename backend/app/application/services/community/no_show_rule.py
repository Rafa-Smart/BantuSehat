"""Aturan pasien tidak datang: murni, tanpa I/O, agar mudah diuji."""
from __future__ import annotations

from datetime import datetime, timedelta

NO_SHOW_GRACE = timedelta(minutes=5)
NO_SHOW_MESSAGE = "Pasien belum masuk dalam 5 menit setelah jadwal dimulai, jadwal ditutup."


def _instant(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def is_no_show(status: str, slot_starts_at: str | None, patient_joined_at: str | None, now: datetime) -> bool:
    """Janji terkonfirmasi yang pasiennya belum masuk setelah jam mulai + [NO_SHOW_GRACE]."""
    if status != "confirmed" or not slot_starts_at or patient_joined_at:
        return False
    return now >= _instant(slot_starts_at) + NO_SHOW_GRACE
