"""Ringkasan profil medis untuk dipertimbangkan saat scan (DermaScan & WoundScan).

Hanya atribut klinis yang dikirim ke model dan ke perhitungan faktor risiko.
Nama, NIK, telepon, alamat, dan kontak darurat sengaja tidak pernah disertakan
(prinsip minimisasi data, UU PDP No. 27/2022).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from typing import Iterable, Optional, Protocol

MAX_ITEMS_PER_FIELD = 10
MAX_ITEM_CHARS = 120

_DIABETES_KEYWORDS = ("diabetes", "kencing manis", "dm tipe", "dm ")
_IMMUNE_KEYWORDS = (
    "hiv", "aids", "kemoterapi", "kanker", "imunosupres", "transplantasi", "steroid", "prednison",
)
_ANTICOAGULANT_KEYWORDS = ("warfarin", "heparin", "clopidogrel", "rivaroxaban", "pengencer darah")

_RISK_NOTE_DIABETES = (
    "Diabetes: luka dapat lebih lambat sembuh dan lebih mudah terinfeksi; "
    "periksakan lebih cepat bila ada tanda infeksi."
)
_RISK_NOTE_IMMUNE = "Daya tahan tubuh menurun: tanda infeksi perlu dipantau lebih ketat."
_RISK_NOTE_ELDERLY = "Usia 60 tahun ke atas: penyembuhan luka umumnya lebih lambat."
_RISK_NOTE_ANTICOAGULANT = "Obat pengencer darah: luka bisa lebih mudah berdarah."


class _ProfileLike(Protocol):
    birth_date: Optional[str]
    gender: Optional[str]
    allergies: list[str]
    chronic_conditions: list[str]
    regular_medications: list[str]


@dataclass(frozen=True)
class ScanProfileContext:
    """Teks ringkas untuk prompt dan daftar faktor risiko deterministik."""

    text: Optional[str]
    risk_flags: tuple[str, ...] = field(default_factory=tuple)


def _clean_items(values: Iterable[str]) -> list[str]:
    cleaned: list[str] = []
    for raw in values:
        item = " ".join(str(raw).split())[:MAX_ITEM_CHARS]
        if item and item not in cleaned:
            cleaned.append(item)
        if len(cleaned) >= MAX_ITEMS_PER_FIELD:
            break
    return cleaned


def _contains_any(items: list[str], keywords: tuple[str, ...]) -> bool:
    haystack = " | ".join(item.lower() for item in items) + " "
    return any(keyword in haystack for keyword in keywords)


def _age_years(birth_date: Optional[str], today: date) -> Optional[int]:
    if not birth_date:
        return None
    try:
        dob = date.fromisoformat(birth_date)
    except ValueError:
        return None
    if dob > today:
        return None
    years = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
    return years


def build_scan_profile_context(profile: _ProfileLike, today: Optional[date] = None) -> ScanProfileContext:
    """Bangun konteks profil yang aman dari profil medis pasien."""
    today = today or date.today()
    lines: list[str] = []

    age = _age_years(profile.birth_date, today)
    if age is not None:
        lines.append(f"Usia: {age} tahun")
    gender = (profile.gender or "").strip().lower()
    if gender in ("male", "female"):
        lines.append("Jenis kelamin: " + ("laki-laki" if gender == "male" else "perempuan"))

    allergies = _clean_items(profile.allergies)
    chronic = _clean_items(profile.chronic_conditions)
    medications = _clean_items(profile.regular_medications)
    if allergies:
        lines.append("Alergi: " + ", ".join(allergies))
    if chronic:
        lines.append("Kondisi kronis: " + ", ".join(chronic))
    if medications:
        lines.append("Obat rutin: " + ", ".join(medications))

    flags: list[str] = []
    if _contains_any(chronic, _DIABETES_KEYWORDS):
        flags.append(_RISK_NOTE_DIABETES)
    if _contains_any(chronic + medications, _IMMUNE_KEYWORDS):
        flags.append(_RISK_NOTE_IMMUNE)
    if age is not None and age >= 60:
        flags.append(_RISK_NOTE_ELDERLY)
    if _contains_any(medications, _ANTICOAGULANT_KEYWORDS):
        flags.append(_RISK_NOTE_ANTICOAGULANT)

    text = "\n".join(lines) or None
    return ScanProfileContext(text=text, risk_flags=tuple(flags))


def merge_patient_context(notes_context: Optional[str], profile_text: Optional[str]) -> Optional[str]:
    """Gabungkan catatan pasien dengan ringkasan profil; kosong jika keduanya kosong."""
    parts = []
    if profile_text:
        parts.append("Profil medis pasien (riwayat, bukan temuan visual):\n" + profile_text)
    if notes_context:
        parts.append(notes_context)
    return "\n".join(parts) or None
