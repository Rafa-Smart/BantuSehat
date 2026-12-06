"""Supabase adapter for patient medical profiles with AEAD encryption."""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any, Optional

from app.core.encryption import DataEncryptor, EncryptionError
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.patient_profile import PatientMedicalProfile
from app.domain.repositories.base_patient_profile_repository import BasePatientProfileRepository


class SupabasePatientProfileRepository(BasePatientProfileRepository):
    def __init__(self, client: Any, encryptor: Optional[DataEncryptor] = None):
        self._client = client
        self._encryptor = encryptor

    def _ready(self) -> None:
        if self._client is None or not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Penyimpanan profil pasien belum dikonfigurasi.")

    def _require_encryptor(self) -> DataEncryptor:
        if self._encryptor is None or not self._encryptor.is_configured:
            raise ThirdPartyServiceError("Kunci enkripsi profil pasien belum dikonfigurasi.")
        return self._encryptor

    async def get_medical_profile(self, user_id: str) -> PatientMedicalProfile:
        self._ready()
        try:
            rows = await self._client.get(
                "profiles",
                {
                    "id": f"eq.{user_id}",
                    "select": (
                        "id,full_name,birth_date,gender,allergies,chronic_conditions,"
                        "emergency_contact,encrypted_medical_profile,"
                        "medical_profile_updated_at,medical_profile_prompted_at"
                    ),
                    "limit": "1",
                },
            )
        except Exception as exc:
            raise ThirdPartyServiceError("Profil pasien belum dapat dimuat.") from exc

        if not rows:
            return PatientMedicalProfile(user_id=user_id)

        row = rows[0]
        token = row.get("encrypted_medical_profile")
        if token:
            try:
                enc = self._require_encryptor()
                payload = enc.decrypt_json(token, aad=f"profile:{user_id}")
            except EncryptionError as exc:
                raise ThirdPartyServiceError("Profil medis terenkripsi tidak dapat didekripsi.") from exc
            return PatientMedicalProfile(
                user_id=user_id,
                full_name=str(payload.get("full_name") or ""),
                birth_date=payload.get("birth_date"),
                gender=payload.get("gender"),
                address=payload.get("address"),
                phone=payload.get("phone"),
                emergency_contact=payload.get("emergency_contact"),
                allergies=[str(x) for x in (payload.get("allergies") or []) if str(x).strip()],
                chronic_conditions=[str(x) for x in (payload.get("chronic_conditions") or []) if str(x).strip()],
                regular_medications=[str(x) for x in (payload.get("regular_medications") or []) if str(x).strip()],
                nik=payload.get("nik"),
                medical_profile_updated_at=row.get("medical_profile_updated_at"),
                medical_profile_prompted_at=row.get("medical_profile_prompted_at"),
            )

        # Fallback to legacy unencrypted columns prior to migration
        allergies = row.get("allergies", [])
        chronic = row.get("chronic_conditions", [])
        gender = row.get("gender")
        birth_date = row.get("birth_date")
        full_name = row.get("full_name")
        if (
            (full_name is not None and not isinstance(full_name, str))
            or (birth_date is not None and not isinstance(birth_date, str))
            or (gender is not None and (not isinstance(gender, str) or gender not in {"male", "female"}))
            or not isinstance(allergies, list)
            or any(not isinstance(value, str) or not value.strip() for value in allergies)
            or not isinstance(chronic, list)
            or any(not isinstance(value, str) or not value.strip() for value in chronic)
        ):
            raise ThirdPartyServiceError("Profil pasien tersimpan tidak valid.")
        return PatientMedicalProfile(
            user_id=user_id,
            full_name=str(full_name or ""),
            birth_date=birth_date,
            gender=gender,
            emergency_contact=row.get("emergency_contact"),
            allergies=[str(x) for x in allergies],
            chronic_conditions=[str(x) for x in chronic],
            medical_profile_updated_at=row.get("medical_profile_updated_at"),
            medical_profile_prompted_at=row.get("medical_profile_prompted_at"),
        )

    async def save_medical_profile(self, profile: PatientMedicalProfile) -> PatientMedicalProfile:
        self._ready()
        enc = self._require_encryptor()
        now_iso = datetime.now(timezone.utc).isoformat()
        payload = {
            "full_name": profile.full_name,
            "birth_date": profile.birth_date,
            "gender": profile.gender,
            "address": profile.address,
            "phone": profile.phone,
            "emergency_contact": profile.emergency_contact,
            "allergies": profile.allergies,
            "chronic_conditions": profile.chronic_conditions,
            "regular_medications": profile.regular_medications,
            "nik": profile.nik,
        }
        try:
            encrypted = enc.encrypt_json(payload, aad=f"profile:{profile.user_id}")
            await self._client.upsert(
                "profiles",
                {
                    "id": profile.user_id,
                    "full_name": "",
                    "birth_date": None,
                    "gender": None,
                    "allergies": [],
                    "chronic_conditions": [],
                    "emergency_contact": None,
                    "encrypted_medical_profile": encrypted,
                    "medical_profile_updated_at": now_iso,
                    "medical_profile_prompted_at": profile.medical_profile_prompted_at or now_iso,
                },
                on_conflict="id",
            )
        except EncryptionError as exc:
            raise ThirdPartyServiceError("Gagal mengenkripsi profil pasien.") from exc
        except Exception as exc:
            raise ThirdPartyServiceError("Profil pasien gagal disimpan.") from exc

        profile.medical_profile_updated_at = now_iso
        if not profile.medical_profile_prompted_at:
            profile.medical_profile_prompted_at = now_iso
        return profile

    async def mark_onboarding_prompted(self, user_id: str) -> None:
        self._ready()
        now_iso = datetime.now(timezone.utc).isoformat()
        try:
            rows = await self._client.get("profiles", {"id": f"eq.{user_id}", "select": "id", "limit": "1"})
            if rows:
                await self._client.patch(
                    "profiles",
                    {"id": f"eq.{user_id}"},
                    {"medical_profile_prompted_at": now_iso},
                )
            else:
                await self._client.upsert(
                    "profiles",
                    {"id": user_id, "full_name": "", "medical_profile_prompted_at": now_iso},
                    on_conflict="id",
                )
        except Exception as exc:
            raise ThirdPartyServiceError("Status onboarding profil gagal diperbarui.") from exc
