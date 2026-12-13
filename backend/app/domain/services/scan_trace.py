"""Jejak langkah analisis scan (DermaScan & WoundScan) yang transparan dan bebas data pasien.

Setiap langkah diturunkan dari hasil pipeline yang benar-benar dijalankan. Detail hanya berisi
angka dan status ringkas; catatan pasien, identitas, dan teks temuan tidak pernah dimasukkan.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

STATUS_OK = "ok"
STATUS_SKIPPED = "skipped"
STATUS_WARNING = "warning"

_MAX_DETAIL_CHARS = 120


@dataclass(frozen=True)
class ScanTraceStep:
    index: int
    name: str
    status: str
    detail: str

    def as_dict(self) -> dict:
        return {"index": self.index, "name": self.name, "status": self.status, "detail": self.detail}


class ScanTrace:
    def __init__(self, kind: str):
        self.kind = kind
        self._steps: list[ScanTraceStep] = []

    def record(self, name: str, status: str = STATUS_OK, detail: str = "") -> None:
        clean_detail = " ".join(detail.split())[:_MAX_DETAIL_CHARS]
        self._steps.append(ScanTraceStep(len(self._steps) + 1, name, status, clean_detail))

    @property
    def steps(self) -> tuple[ScanTraceStep, ...]:
        return tuple(self._steps)

    def as_dicts(self) -> list[dict]:
        return [step.as_dict() for step in self._steps]


def _profile_step(trace: ScanTrace, include_profile: bool, profile_loaded: bool, factor_count: int) -> None:
    if not include_profile:
        trace.record("konteks_profil", STATUS_SKIPPED, "pengguna tidak menyertakan profil")
    elif profile_loaded:
        trace.record("konteks_profil", STATUS_OK, f"{factor_count} faktor risiko profil")
    else:
        trace.record("konteks_profil", STATUS_WARNING, "profil tidak tersedia; scan tanpa profil")


def build_wound_trace(
    *,
    include_profile: bool,
    profile_loaded: bool,
    profile_factor_count: int,
    first_aid_count: int,
    citation_count: int,
    emergency_level: str,
    saved: bool,
) -> ScanTrace:
    trace = ScanTrace("wound")
    trace.record("validasi_input", detail="berkas gambar dan catatan valid")
    trace.record("gerbang_kualitas", detail="metadata dihapus; kualitas foto lolos")
    _profile_step(trace, include_profile, profile_loaded, profile_factor_count)
    trace.record("klasifikasi_visual", detail="respons vision tervalidasi")
    trace.record("aturan_triase", detail=f"level {emergency_level}")
    trace.record("pertolongan_pertama", detail=f"{first_aid_count} langkah")
    if citation_count:
        trace.record("sitasi_rag", detail=f"{citation_count} sitasi Kemenkes")
    else:
        trace.record("sitasi_rag", STATUS_WARNING, "tidak ada sitasi yang cocok")
    trace.record("penyimpanan", STATUS_OK if saved else STATUS_WARNING, "rekaman tersimpan" if saved else "rekaman belum tersimpan")
    return trace


def build_skin_trace(
    *,
    include_profile: bool,
    profile_loaded: bool,
    profile_factor_count: int,
    risk_level: str,
    citation_count: int,
    saved: bool,
    scope_passed: bool,
    scope_note: Optional[str] = None,
) -> ScanTrace:
    trace = ScanTrace("skin")
    trace.record("validasi_input", detail="berkas gambar dan catatan valid")
    trace.record("gerbang_kualitas", detail="metadata dihapus; kualitas foto lolos")
    _profile_step(trace, include_profile, profile_loaded, profile_factor_count)
    trace.record("klasifikasi_visual", detail="respons vision tervalidasi")
    if scope_passed:
        trace.record("gerbang_cakupan", detail="lesi berpigmen; kriteria ABCDE diterapkan")
    else:
        trace.record("gerbang_cakupan", STATUS_WARNING, scope_note or "di luar cakupan lesi berpigmen")
    trace.record("aturan_risiko", detail=f"risiko {risk_level}")
    if citation_count:
        trace.record("sitasi_rag", detail=f"{citation_count} sitasi Kemenkes")
    else:
        trace.record("sitasi_rag", STATUS_WARNING, "tidak ada sitasi yang cocok")
    trace.record("penyimpanan", STATUS_OK if saved else STATUS_WARNING, "rekaman tersimpan" if saved else "rekaman belum tersimpan")
    return trace
