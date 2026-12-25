"""Aturan murni untuk tanggal mulai dan lama pengingat dari kalimat pengguna (tanpa LLM, tanpa I/O).

Hasilnya relatif ("besok" = 1 hari dari hari ini), bukan tanggal mutlak, supaya zona waktu
pengguna yang menentukan tanggal sebenarnya di popup. Tidak ada tebakan: bila tidak disebut,
nilainya None dan popup memakai bawaan form Pengingat.
"""

import re
from typing import Optional, Tuple

MAX_DURATION_DAYS = 365

_NUMBER_WORDS = {
    "satu": 1, "dua": 2, "tiga": 3, "empat": 4, "lima": 5,
    "enam": 6, "tujuh": 7, "delapan": 8, "sembilan": 9, "sepuluh": 10,
}
_UNIT_DAYS = {"hari": 1, "minggu": 7, "pekan": 7, "bulan": 30}

_START_PATTERNS: Tuple[Tuple[re.Pattern, int], ...] = (
    (re.compile(r"\blusa\b"), 2),
    (re.compile(r"\bbesok\b"), 1),
    (re.compile(r"\b(?:hari ini|sekarang|mulai hari ini)\b"), 0),
)
_DURATION_NUMBER_RE = re.compile(
    r"\b(?:selama|sampai|hingga|untuk|durasi)?\s*(\d{1,3}|" + "|".join(_NUMBER_WORDS) + r")\s*(hari|minggu|pekan|bulan)\b"
)
_DURATION_SINGLE_RE = re.compile(r"\b(?:selama|sampai|hingga|untuk)?\s*(seminggu|sepekan|sebulan)\b")
# "3 kali sehari" bukan lama pengobatan; "sehari" tidak cocok dengan pola angka di atas.
_FREQUENCY_RE = re.compile(r"\d+\s*(?:x|kali)\s*(?:sehari|per hari|\/hari)")


def parse_start_offset_days(text: str) -> Optional[int]:
    """Berapa hari dari hari ini pengingat mulai; None bila tidak disebut."""
    lowered = text.lower()
    for pattern, offset in _START_PATTERNS:
        if pattern.search(lowered):
            return offset
    return None


def parse_duration_days(text: str) -> Optional[int]:
    """Lama pengingat dalam hari (1..365); None bila tidak disebut."""
    lowered = _FREQUENCY_RE.sub(" ", text.lower())
    single = _DURATION_SINGLE_RE.search(lowered)
    if single is not None:
        return 7 if single.group(1) in ("seminggu", "sepekan") else 30
    match = _DURATION_NUMBER_RE.search(lowered)
    if match is None:
        return None
    raw = match.group(1)
    count = int(raw) if raw.isdigit() else _NUMBER_WORDS[raw]
    days = count * _UNIT_DAYS[match.group(2)]
    return days if 1 <= days <= MAX_DURATION_DAYS else None
