from dataclasses import dataclass, field
from typing import List, Optional


@dataclass(frozen=True)
class ReminderDraft:
    """Usulan pengingat dari chat. Belum disimpan; pengguna memverifikasi di popup."""

    name: str
    matched_name: Optional[str] = None
    bpom_ref: Optional[str] = None
    times: List[str] = field(default_factory=list)
    missing: List[str] = field(default_factory=list)
    # Relatif terhadap hari ini di zona waktu pengguna; None = tidak disebut.
    start_offset_days: Optional[int] = None
    duration_days: Optional[int] = None

    @property
    def verified(self) -> bool:
        return self.bpom_ref is not None


@dataclass(frozen=True)
class ReminderIntent:
    """Hasil membaca pesan pengguna (bahasa apa pun): apakah minta pengingat, dan rinciannya."""

    is_reminder_request: bool
    medicines: List[str] = field(default_factory=list)
    times: List[str] = field(default_factory=list)
    ambiguous_time: bool = False
    start_offset_days: Optional[int] = None
    duration_days: Optional[int] = None
