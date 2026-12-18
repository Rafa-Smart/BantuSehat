"""Normalisasi nilai dan satuan hasil laboratorium (tanpa I/O)."""

import re
from typing import Optional

from app.infrastructure.standards.loinc_kemenkes_dictionary import find_loinc_entry


def parse_numeric_value(val_str: str) -> Optional[float]:
    """
    Membersihkan format angka Indonesia atau internasional:
    Contoh: '14,5' -> 14.5; '150.000' -> 150000.0; '9.2' -> 9.2
    """
    cleaned = val_str.strip().replace(" ", "")
    if "," in cleaned and "." in cleaned:
        decimal_mark = "," if cleaned.rfind(",") > cleaned.rfind(".") else "."
        grouping_mark = "." if decimal_mark == "," else ","
        cleaned = cleaned.replace(grouping_mark, "").replace(decimal_mark, ".")
    elif "," in cleaned or "." in cleaned:
        mark = "," if "," in cleaned else "."
        if re.fullmatch(rf"\d{{1,3}}(?:{re.escape(mark)}\d{{3}})+", cleaned):
            cleaned = cleaned.replace(mark, "")
        else:
            cleaned = cleaned.replace(mark, ".")
    try:
        value = float(cleaned)
        return value if value == value and abs(value) != float("inf") else None
    except ValueError:
        return None


def normalize_unit(unit: str) -> str:
    return re.sub(r"\s", "", unit.lower().replace("μ", "u").replace("µ", "u")).replace("microliter", "ul")


_PER_UL_UNITS = {
    "/ul", "ul-1", "cells/ul", "cell/ul", "10^3/ul", "10*3/ul", "10³/ul", "10e3/ul", "x10^3/ul",
    "x10³/ul", "10^3cells/ul", "10³cells/ul", "ribu/ul", "rb/ul", "k/ul", "thousand/ul",
}
_THOUSAND_PREFIXES = ("10^3", "10*3", "10³", "10e3", "x10^3", "x10³", "ribu", "rb/", "k/", "thousand")


def normalize_lab_unit(source_unit: str, entry: dict, value: float) -> Optional[float]:
    """Convert only recognized equivalent units; reject unsupported/missing units."""
    source = normalize_unit(source_unit).replace("×", "x")
    source = re.sub(r"/ull$", "/ul", source)
    source = {"x10e3/ul": "10e3/ul", "x10e6/ul": "10^6/ul"}.get(source, source)
    target = normalize_unit(entry["unit"]).replace("×", "x")
    if source == target:
        return value

    if entry["canonical_name"] == "Hemoglobin":
        if source in {"g/l", "gpl"} and target == "g/dl":
            return value / 10
        if source in {"mg/dl", "mgperdl"} and target == "g/dl":
            return value / 1000

    if entry["unit"] == "/uL" and source in _PER_UL_UNITS:
        if source.startswith(_THOUSAND_PREFIXES):
            return value * 1000
        return value

    if entry["unit"] == "10^6/uL" and source in {"10^6/ul", "x10^6/ul", "10⁶/ul", "million/ul"}:
        return value
    if entry["unit"] == "10^6/uL" and source == "1076/ul":
        # Common OCR rendering of the superscript caret in "10^6/uL".
        return value
    return None


def extract_unit(text: str) -> Optional[str]:
    match = re.search(
        r"(?i)(?:g\s*/\s*d[lL]|g\s*/\s*[lL]|mg\s*/\s*d[lL]|"
        r"(?:x\s*)?(?:10\s*(?:\^\s*3|\^\s*6|³|⁶|e[36])|10\s*\*\s*3)\s*(?:cells?\s*)?\s*/\s*[uµμ]?[lL]|"
        r"(?:ribu|rb|k|thousand)\s*/\s*[uµμ]?[lL]+|"
        r"10\s*\^\s*6\s*/\s*[uµμ]?[lL]|1076\s*/\s*[uµμ]?[lL]|million\s*/\s*[uµμ]?[lL]|"
        r"cells?\s*/\s*[uµμ]?[lL]+|/[uµμ]?[lL]|%|mg\s*/\s*[dD][lL]|"
        r"(?:IU|mIU|U)\s*/\s*[lL]|[uµμ]?kat\s*/\s*[lL]|fL|pg)",
        text,
    )
    return match.group(0).strip() if match else None


def lab_signal_score(text: str) -> int:
    """Score OCR candidates by complete-looking lab rows, not raw text length."""
    score = 0
    for line in text.splitlines():
        if find_loinc_entry(line) and re.search(r"\d", line) and extract_unit(line):
            score += 1
    return score
