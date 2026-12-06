"""Use case for patient medical profile onboarding, retrieval, and updates."""

from __future__ import annotations

import re
from datetime import date
from typing import Any, Optional

from app.domain.entities.patient_profile import PatientMedicalProfile
from app.domain.repositories.base_patient_profile_repository import BasePatientProfileRepository


def _clean_opt_str(value: Any, max_len: int = 200) -> Optional[str]:
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    if len(text) > max_len:
        raise ValueError(f"Panjang isian maksimal {max_len} karakter.")
    return text


def _clean_list(values: Any, max_items: int = 30) -> list[str]:
    if values is None:
        return []
    if not isinstance(values, list):
        raise ValueError("Daftar riwayat medis harus berupa array.")
    cleaned: list[str] = []
    for item in values:
        text = str(item).strip()
        if text and text not in cleaned:
            cleaned.append(text[:120])
    if len(cleaned) > max_items:
        raise ValueError(f"Maksimal {max_items} item.")
    return cleaned


class ManageMedicalProfileUseCase:
    def __init__(self, repository: BasePatientProfileRepository):
        self._repo = repository

    async def get(self, user_id: str) -> PatientMedicalProfile:
        return await self._repo.get_medical_profile(user_id)

    async def skip_onboarding(self, user_id: str) -> PatientMedicalProfile:
        await self._repo.mark_onboarding_prompted(user_id)
        return await self._repo.get_medical_profile(user_id)

    async def update(self, user_id: str, data: dict[str, Any]) -> PatientMedicalProfile:
        existing = await self._repo.get_medical_profile(user_id)

        full_name = _clean_opt_str(data.get("full_name"), 120) or ""
        birth_date = _clean_opt_str(data.get("birth_date"), 16)
        if birth_date is not None:
            try:
                parsed_dob = date.fromisoformat(birth_date)
            except ValueError as exc:
                raise ValueError("Format tanggal lahir harus YYYY-MM-DD.") from exc
            if parsed_dob > date.today():
                raise ValueError("Tanggal lahir tidak boleh di masa depan.")

        gender = _clean_opt_str(data.get("gender"), 16)
        if gender is not None and gender not in {"male", "female"}:
            raise ValueError("Gender harus 'male' atau 'female'.")

        nik = _clean_opt_str(data.get("nik"), 20)
        if nik is not None and not re.fullmatch(r"\d{16}", nik):
            raise ValueError("NIK harus terdiri dari 16 digit angka.")

        updated = PatientMedicalProfile(
            user_id=user_id,
            full_name=full_name,
            birth_date=birth_date,
            gender=gender,
            address=_clean_opt_str(data.get("address"), 300),
            phone=_clean_opt_str(data.get("phone"), 32),
            emergency_contact=_clean_opt_str(data.get("emergency_contact"), 160),
            allergies=_clean_list(data.get("allergies")),
            chronic_conditions=_clean_list(data.get("chronic_conditions")),
            regular_medications=_clean_list(data.get("regular_medications")),
            nik=nik,
            medical_profile_prompted_at=existing.medical_profile_prompted_at,
        )
        return await self._repo.save_medical_profile(updated)
