"""Repository port for encrypted patient medical profiles."""

from __future__ import annotations

from typing import Protocol

from app.domain.entities.patient_profile import PatientMedicalProfile


class BasePatientProfileRepository(Protocol):
    async def get_medical_profile(self, user_id: str) -> PatientMedicalProfile: ...

    async def save_medical_profile(self, profile: PatientMedicalProfile) -> PatientMedicalProfile: ...

    async def mark_onboarding_prompted(self, user_id: str) -> None: ...
