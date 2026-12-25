"""Aturan kapan chat dengan dokter terbuka. Murni, tanpa I/O, agar mudah diuji."""
from __future__ import annotations

from datetime import datetime, timedelta

CHAT_WINDOW = timedelta(days=7)
CHAT_OPENING_STATUSES = ("confirmed", "completed")
CHAT_DENIED_MESSAGE = "Chat dengan dokter dibuka setelah janji konsultasi disetujui"


def is_doctor_member(member: dict) -> bool:
    """Dokter terverifikasi, atau dokter yang ditangguhkan (peran turun ke pemohon)."""
    if member.get("role") == "doctor":
        return True
    return member.get("role") == "doctor_applicant" and member.get("doctor_status") == "suspended"


def appointment_opens_chat(status: str, slot_ends_at: str, now: datetime, *, actor_is_doctor: bool = False) -> bool:
    """Janji menyetujui chat; pasien dibatasi [CHAT_WINDOW] setelah sesi berakhir, dokter tidak.

    Dokter tetap perlu bisa menanyakan kabar atau menindaklanjuti pasien yang pernah ia layani.
    """
    if status not in CHAT_OPENING_STATUSES:
        return False
    if actor_is_doctor:
        return True
    ends_at = datetime.fromisoformat(slot_ends_at.replace("Z", "+00:00"))
    return ends_at >= now - CHAT_WINDOW
