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
