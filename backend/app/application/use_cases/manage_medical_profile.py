"""Use case for patient medical profile onboarding, retrieval, and updates."""

from __future__ import annotations

import re
from datetime import date
from typing import Any, Optional

from app.domain.entities.patient_profile import PatientMedicalProfile
from app.domain.repositories.base_patient_profile_repository import BasePatientProfileRepository
from app.domain.services.telegram_auth_verifier import normalize_indonesia_phone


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


def _normalize_phone_safe(phone: Optional[str]) -> Optional[str]:
    if not phone:
        return None
    try:
        return normalize_indonesia_phone(phone)
    except ValueError:
        return phone


class ManageMedicalProfileUseCase:
    def __init__(self, repository: BasePatientProfileRepository, telegram_repo: Any = None):
        self._repo = repository
        self._telegram_repo = telegram_repo

    async def get(self, user_id: str) -> PatientMedicalProfile:
        profile = await self._repo.get_medical_profile(user_id)
        if not profile.phone and self._telegram_repo is not None:
            try:
                tg = await self._telegram_repo.get_profile(user_id)
                tg_phone = (tg or {}).get("phone_number")
                if tg_phone:
                    profile.phone = str(tg_phone).strip()
            except Exception:
                pass
        return profile

    async def skip_onboarding(self, user_id: str) -> PatientMedicalProfile:
        await self._repo.mark_onboarding_prompted(user_id)
        return await self.get(user_id)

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

        phone = _normalize_phone_safe(_clean_opt_str(data.get("phone"), 32))

        updated = PatientMedicalProfile(
            user_id=user_id,
            full_name=full_name,
            birth_date=birth_date,
            gender=gender,
            address=_clean_opt_str(data.get("address"), 300),
            phone=phone,
            emergency_contact=_clean_opt_str(data.get("emergency_contact"), 160),
            # Kontak darurat & pengaturan SOS dikelola lewat /sos; menyimpan profil tidak boleh menimpanya
            # (jika ditimpa, kontak yang sudah menekan Start di Telegram kembali "belum terhubung").
            emergency_contacts=[c for c in (existing.emergency_contacts or []) if c.id != "legacy-1"],
            sos_settings=existing.sos_settings,
            allergies=_clean_list(data.get("allergies")),
            chronic_conditions=_clean_list(data.get("chronic_conditions")),
            regular_medications=_clean_list(data.get("regular_medications")),
            nik=nik,
            medical_profile_prompted_at=existing.medical_profile_prompted_at,
        )
        saved = await self._repo.save_medical_profile(updated)
        if phone and self._telegram_repo is not None:
            try:
                await self._telegram_repo.update_profile(user_id, {"phone_number": phone})
            except Exception:
                pass
        return saved
