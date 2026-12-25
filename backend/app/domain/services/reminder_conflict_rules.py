"""Aturan konflik sinkron pengingat lintas perangkat (web dan Android) berbasis waktu ubah."""
from datetime import datetime, timezone
from typing import Optional


def parse_instant(value: Optional[str]) -> Optional[datetime]:
    """ISO-8601 (boleh berakhiran Z) menjadi datetime UTC; None bila kosong atau tidak valid."""
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def clamp_to_now(instant: Optional[datetime], now: datetime) -> datetime:
    """Waktu ubah dari klien tidak boleh di masa depan (jam perangkat melenceng)."""
    if instant is None or instant > now:
        return now
    return instant


def is_stale_write(incoming_updated_at: Optional[str], server_updated_at: Optional[str]) -> bool:
    """
    True bila salinan klien lebih tua dari yang sudah tersimpan di server, sehingga tidak boleh
    menimpa (mis. salinan aktif milik web tidak boleh menghidupkan lagi pengingat yang sudah
    dihapus di Android). Baris baru (belum ada di server) tidak pernah basi.
    """
    server = parse_instant(server_updated_at)
    if server is None:
        return False
    incoming = parse_instant(incoming_updated_at)
    if incoming is None:
        return True
    return incoming < server
