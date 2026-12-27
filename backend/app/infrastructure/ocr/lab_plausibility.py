"""Penjaga kewajaran angka lab hasil OCR (angka/rujukan salah baca ditolak, bukan dipercaya)."""

import re
from typing import Optional, Tuple

# Rujukan bersatuan sendiri (mis. '(120 - 160 g/L)') dikonversi tersendiri, bukan salah baca.
_TRAILING_UNIT_PATTERN = re.compile(r"\d\s*[A-Za-zµμ%]+\s*/\s*[A-Za-zµμ]+\s*\)?\s*$")


def has_trailing_unit(line: str) -> bool:
    return bool(_TRAILING_UNIT_PATTERN.search(line))


_REVERSED_RANGE = re.compile(r"(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)\s*$")


def has_reversed_range(line: str) -> bool:
    """Rujukan tercetak terbalik (mis. '45 -11.0' dari '4.5-11.0') pasti salah baca."""
    m = _REVERSED_RANGE.search(line)
    if not m:
        return False
    low, high = (float(g.replace(",", ".")) for g in m.groups())
    return low > high


def _bounds(entry: dict) -> Optional[Tuple[float, float]]:
    male, female = entry.get("male_range"), entry.get("female_range")
    if not male or not female:
        return None
    return min(male[0], female[0]), max(male[1], female[1])


def interval_is_implausible(entry: dict, interval: Tuple[float, float]) -> bool:
    """Rujukan tercetak jauh dari wajar (mis. '12.0-155' dari '12.0-15.5') tidak dipakai."""
    bounds = _bounds(entry)
    if bounds is None:
        return False
    return interval[1] > bounds[1] * 3 or interval[0] < bounds[0] * 0.3 or interval[0] > bounds[1]
