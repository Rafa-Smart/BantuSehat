from uuid import UUID

from app.domain.entities.patient_consent import (
    PATIENT_PRIVACY_NOTICE_VERSION,
    PatientConsent,
)
from app.domain.repositories.base_patient_consent_repository import (
    BasePatientConsentRepository,
)


class RecordPatientConsentUseCase:
    def __init__(self, repository: BasePatientConsentRepository):
        self._repository = repository

    async def execute(
        self,
        user_id: str,
        notice_version: str,
        privacy_notice_accepted: bool,
        health_data_processing_accepted: bool,
        ai_processing_acknowledged: bool,
    ) -> PatientConsent:
        try:
            owner_id = str(UUID(user_id))
        except (TypeError, ValueError, AttributeError):
            raise ValueError("Sesi pasien tidak valid.") from None
        if notice_version != PATIENT_PRIVACY_NOTICE_VERSION:
            raise ValueError("Pemberitahuan privasi sudah diperbarui. Muat ulang sebelum menyetujui.")
        if not all((privacy_notice_accepted, health_data_processing_accepted, ai_processing_acknowledged)):
            raise ValueError("Semua persetujuan wajib harus diberikan sebelum fitur kesehatan digunakan.")
        existing = await self._repository.get_current_consent(
            owner_id, PATIENT_PRIVACY_NOTICE_VERSION
        )
        if existing is not None:
            return existing
        return await self._repository.record_consent(
            owner_id, PATIENT_PRIVACY_NOTICE_VERSION
        )
