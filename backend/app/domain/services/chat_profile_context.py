"""Konteks profil medis untuk chat AI: teks aman untuk prompt + fakta yang tak perlu ditanyakan lagi.

Nama, NIK, telepon, alamat, dan kontak darurat tidak pernah disertakan.
Fakta "tidak ada" (mis. tanpa alergi) hanya dianggap diketahui bila profil medis
pernah diisi/disimpan pasien; profil kosong yang belum pernah diisi TIDAK dianggap jawaban.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from typing import Optional, Protocol

from app.domain.services.scan_profile_context import ScanProfileContext, build_scan_profile_context

KEY_LABELS = {
    "allergy": "alergi",
    "medication": "obat rutin",
    "comorbidity": "riwayat penyakit",
    "pregnancy": "status kehamilan (tidak relevan)",
}


class _ProfileLike(Protocol):
    birth_date: Optional[str]
    gender: Optional[str]
    allergies: list[str]
    chronic_conditions: list[str]
    regular_medications: list[str]
    medical_profile_updated_at: Optional[str]


@dataclass(frozen=True)
class ChatProfileContext:
    text: Optional[str]
    known_keys: frozenset[str] = field(default_factory=frozenset)

    @property
    def covered_labels(self) -> list[str]:
        return [KEY_LABELS[key] for key in sorted(self.known_keys) if key in KEY_LABELS]


def derive_profile_known_keys(profile: _ProfileLike) -> frozenset[str]:
    """Kunci fakta (lihat FACT_PATTERNS) yang sudah terjawab oleh profil."""
    completed = bool(profile.medical_profile_updated_at)
    keys: set[str] = set()
    if profile.allergies or completed:
        keys.add("allergy")
    if profile.regular_medications or completed:
        keys.add("medication")
    if profile.chronic_conditions or completed:
        keys.add("comorbidity")
    if (profile.gender or "").strip().lower() == "male":
        keys.add("pregnancy")
    return frozenset(keys)


def build_chat_profile_context(profile: _ProfileLike, today: Optional[date] = None) -> ChatProfileContext:
    scan_ctx: ScanProfileContext = build_scan_profile_context(profile, today)
    lines = [scan_ctx.text] if scan_ctx.text else []
    lines.extend(f"Catatan risiko: {flag}" for flag in scan_ctx.risk_flags)
    known = derive_profile_known_keys(profile)
    if known and not (profile.allergies or profile.regular_medications or profile.chronic_conditions):
        lines.append("Profil terisi: pasien tidak melaporkan alergi/obat rutin/penyakit kronis yang tercatat.")
    return ChatProfileContext(text="\n".join(lines) or None, known_keys=known)
