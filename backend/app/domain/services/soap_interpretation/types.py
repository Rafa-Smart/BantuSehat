"""Tipe bersama penafsiran hasil untuk catatan SOAP: apa hasilnya, artinya, dan langkah berikutnya."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List, Optional

NORMAL = "normal"
WATCH = "perhatian"
URGENT = "segera"
INFO = "info"

SELF_TEST_NOTE = "Ini skrining mandiri, bukan pemeriksaan resmi."


@dataclass(frozen=True)
class Interpretation:
    """Satu temuan dalam bahasa awam. `level` menentukan penekanan di ringkasan dan penilaian."""

    result: str
    meaning: str
    next_step: str
    level: str = INFO

    def lines(self) -> List[str]:
        out = [self.result]
        if self.meaning:
            out.append(f"Artinya: {self.meaning}")
        if self.next_step:
            out.append(f"Langkah: {self.next_step}")
        return out

    def as_dict(self) -> Dict[str, str]:
        return {"result": self.result, "meaning": self.meaning, "next_step": self.next_step, "level": self.level}


def num(value: Any) -> Optional[float]:
    """Angka valid (bukan bool/NaN) atau None."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value) if value == value else None


def fmt(value: float) -> str:
    return str(int(value)) if float(value).is_integer() else f"{value:.1f}"


def ratio_text(heard: int, total: int) -> str:
    return f"{heard} dari {total}"
