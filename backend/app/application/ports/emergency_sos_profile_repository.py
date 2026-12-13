"""Port repositori profil medis untuk use case SOS darurat."""

from typing import Any, Optional, Protocol

from app.domain.entities.patient_profile import EmergencyContactItem, PatientMedicalProfile


class EmergencySosProfileRepository(Protocol):
    async def get_medical_profile(self, user_id: str) -> PatientMedicalProfile: ...

    async def save_medical_profile(self, profile: PatientMedicalProfile) -> PatientMedicalProfile: ...

    async def lookup_telegram_by_phone(self, phone: str) -> dict[str, Any]: ...

    async def bind_emergency_contact_by_invite_token(
        self,
        user_id: str,
        invite_token: str,
        chat_id: int,
        username: Optional[str],
    ) -> Optional[EmergencyContactItem]: ...
