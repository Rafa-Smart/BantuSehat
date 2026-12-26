"""Mengenali kapan pesan chat meminta AI membaca data pribadi pengguna (aturan kata kunci, tanpa AI)."""

from __future__ import annotations

import re
from datetime import date
from typing import Optional

PROFILE = "profile"
REMINDERS = "reminders"
SOAP = "soap"
MEASUREMENTS = "measurements"

_PATTERNS: dict[str, tuple[str, ...]] = {
    PROFILE: (
        r"siapa\s+(saya|aku|gue)", r"\b(data|profil|identitas|nama|umur|usia|alergi)\s+(saya|aku|ku)\b",
        r"tentang\s+(saya|aku)", r"kenal\s+(saya|aku)", r"jelaskan\s+(tentang\s+)?(saya|aku)",
        r"penyakit\s+(saya|aku)", r"obat\s+rutin",
    ),
    REMINDERS: (
        r"pengingat", r"jadwal\s+(minum\s+)?obat", r"minum\s+obat", r"sudah\s+minum", r"belum\s+minum",
        r"obat\s+(saya|aku)?\s*hari\s+ini", r"kepatuhan",
    ),
    SOAP: (
        r"\bsoap\b", r"rekam\s+medis", r"catatan\s+medis", r"riwayat\s+(konsultasi|sakit|penyakit)",
        r"hasil\s+(konsultasi|soap)", r"\b(soap|rekam)\s+(saya|aku|terakhir|kemarin)",
    ),
    MEASUREMENTS: (
        r"tekanan\s+darah", r"\btensi\b", r"gula\s+darah", r"suhu\s+tubuh", r"saturasi", r"\bspo2\b",
        r"deteksi\s+dini", r"hasil\s+tes", r"hasil\s+(pengukuran|cek)", r"riwayat\s+(pengukuran|tes)",
        r"detak\s+jantung", r"berat\s+badan", r"catatan\s+tubuh", r"jam\s+tidur|lama\s+tidur",
    ),
}

_MONTHS = {
    "januari": 1, "februari": 2, "maret": 3, "april": 4, "mei": 5, "juni": 6, "juli": 7,
    "agustus": 8, "september": 9, "oktober": 10, "november": 11, "desember": 12,
}
_STOPWORDS = frozenset(
    "yang dengan untuk dari pada saya aku tolong coba baca bacakan lihat jelaskan tanggal soap rekam medis "
    "tentang hasil apa bagaimana kenapa apakah sudah belum hari ini itu ada tidak bisa dan atau saat waktu "
    "catatan riwayat terakhir kemarin lalu".split()
)


def detect_personal_topics(message: str) -> frozenset[str]:
    text = (message or "").lower()
    return frozenset(topic for topic, pats in _PATTERNS.items() if any(re.search(p, text) for p in pats))


def message_keywords(message: str) -> list[str]:
    words = re.findall(r"[a-z]{4,}", (message or "").lower())
    return [w for w in dict.fromkeys(words) if w not in _STOPWORDS and w not in _MONTHS]


def mentioned_date(message: str, today: date) -> Optional[date]:
    """Tanggal yang disebut pesan: 'tanggal 5 desember', '2026-12-05', 'kemarin', 'hari ini'."""
    text = (message or "").lower()
    iso = re.search(r"(\d{4})-(\d{2})-(\d{2})", text)
    if iso:
        try:
            return date(int(iso[1]), int(iso[2]), int(iso[3]))
        except ValueError:
            return None
    named = re.search(r"(\d{1,2})\s+(" + "|".join(_MONTHS) + r")(?:\s+(\d{4}))?", text)
    if named:
        year = int(named[3]) if named[3] else today.year
        try:
            return date(year, _MONTHS[named[2]], int(named[1]))
        except ValueError:
            return None
    if "kemarin" in text:
        return date.fromordinal(today.toordinal() - 1)
    if "hari ini" in text:
        return today
    return None
