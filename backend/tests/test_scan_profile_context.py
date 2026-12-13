"""Konteks profil untuk scan: privasi, faktor risiko deterministik, dan fallback aman."""

import asyncio
from dataclasses import dataclass, field
from datetime import date

from app.application.use_cases.scan_profile_loader import load_scan_profile_context
from app.domain.services.scan_profile_context import build_scan_profile_context, merge_patient_context

TODAY = date(2026, 12, 12)


@dataclass
class _Profile:
    full_name: str = "Budi Santoso"
    birth_date: str | None = "1960-05-01"
    gender: str | None = "male"
    phone: str | None = "+6281234567890"
    address: str | None = "Jl. Mawar No. 1"
    nik: str | None = "3271000000000001"
    emergency_contact: str | None = "Siti 08123"
    allergies: list[str] = field(default_factory=lambda: ["Penisilin"])
    chronic_conditions: list[str] = field(default_factory=lambda: ["Diabetes melitus tipe 2"])
    regular_medications: list[str] = field(default_factory=lambda: ["Warfarin 2 mg"])


def test_context_contains_only_clinical_attributes_and_never_identity():
    ctx = build_scan_profile_context(_Profile(), today=TODAY)
    assert "Usia: 66 tahun" in ctx.text
    assert "Jenis kelamin: laki-laki" in ctx.text
    assert "Alergi: Penisilin" in ctx.text
    for private in ("Budi", "Santoso", "3271000000000001", "+6281234567890", "Mawar", "Siti"):
        assert private not in ctx.text


def test_risk_flags_are_deterministic_and_match_profile():
    ctx = build_scan_profile_context(_Profile(), today=TODAY)
    joined = " ".join(ctx.risk_flags)
    assert "Diabetes" in joined
    assert "Usia 60 tahun ke atas" in joined
    assert "pengencer darah" in joined
    assert "Daya tahan tubuh" not in joined


def test_no_flags_for_young_healthy_profile():
    profile = _Profile(birth_date="2000-01-01", allergies=[], chronic_conditions=[], regular_medications=[])
    ctx = build_scan_profile_context(profile, today=TODAY)
    assert ctx.risk_flags == ()
    assert ctx.text == "Usia: 26 tahun\nJenis kelamin: laki-laki"


def test_empty_profile_yields_no_text():
    profile = _Profile(birth_date=None, gender=None, allergies=[], chronic_conditions=[], regular_medications=[])
    ctx = build_scan_profile_context(profile, today=TODAY)
    assert ctx.text is None and ctx.risk_flags == ()


def test_invalid_or_future_birth_date_is_ignored():
    assert "Usia" not in build_scan_profile_context(_Profile(birth_date="bukan-tanggal"), today=TODAY).text
    assert "Usia" not in build_scan_profile_context(_Profile(birth_date="2030-01-01"), today=TODAY).text


def test_long_or_duplicate_items_are_bounded():
    profile = _Profile(allergies=["x" * 500] + ["Alergi A"] * 5, chronic_conditions=[f"k{i}" for i in range(30)])
    ctx = build_scan_profile_context(profile, today=TODAY)
    assert "x" * 120 in ctx.text and "x" * 121 not in ctx.text
    assert ctx.text.count("Alergi A") == 1
    chronic_line = next(line for line in ctx.text.splitlines() if line.startswith("Kondisi kronis"))
    assert chronic_line.count(",") == 9  # maksimal 10 item


def test_merge_keeps_notes_and_profile_and_handles_none():
    merged = merge_patient_context("Catatan pasien: terkena pisau", "Usia: 30 tahun")
    assert "Usia: 30 tahun" in merged and "terkena pisau" in merged
    assert merge_patient_context(None, None) is None


class _Repo:
    def __init__(self, profile=None, error=None):
        self._profile = profile
        self._error = error
        self.calls = 0

    async def get_medical_profile(self, user_id):
        self.calls += 1
        if self._error:
            raise self._error
        return self._profile


def test_loader_skips_repository_when_user_did_not_opt_in():
    repo = _Repo(profile=_Profile())
    assert asyncio.run(load_scan_profile_context(repo, "u1", include_profile=False)) is None
    assert repo.calls == 0


def test_loader_returns_context_when_opted_in():
    ctx = asyncio.run(load_scan_profile_context(_Repo(profile=_Profile()), "u1", include_profile=True))
    assert ctx is not None and "Alergi: Penisilin" in ctx.text


def test_loader_failure_does_not_block_scan():
    repo = _Repo(error=RuntimeError("db down"))
    assert asyncio.run(load_scan_profile_context(repo, "u1", include_profile=True)) is None
