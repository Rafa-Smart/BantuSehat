"""Memilih rekam SOAP hari ini (zona WIB) dari daftar rekam pasien."""

from datetime import date, datetime, timezone
from typing import Iterable, Optional
from zoneinfo import ZoneInfo

from app.domain.entities.soap_record import SoapMedicalRecord

LOCAL_TZ = ZoneInfo("Asia/Jakarta")


def _parse_created_at(value: str) -> Optional[datetime]:
    try:
        parsed = datetime.fromisoformat(value)
    except (TypeError, ValueError):
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def pick_today_record(records: Iterable[SoapMedicalRecord], now: datetime) -> Optional[SoapMedicalRecord]:
    """Rekam terbaru yang dibuat pada tanggal lokal `now`; None bila belum ada."""
    today: date = now.astimezone(LOCAL_TZ).date()
    dated = []
    for record in records:
        created = _parse_created_at(record.created_at)
        if created is not None and created.astimezone(LOCAL_TZ).date() == today:
            dated.append((created, record))
    return max(dated, key=lambda item: item[0])[1] if dated else None
