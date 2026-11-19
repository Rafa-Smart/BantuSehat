from uuid import UUID

from app.domain.entities.patient_consent import (
    PATIENT_PRIVACY_NOTICE_VERSION,
    PatientConsent,
)
from app.domain.repositories.base_patient_consent_repository import (
    BasePatientConsentRepository,
)


class GetPatientConsentUseCase:
    def __init__(self, repository: BasePatientConsentRepository):
        self._repository = repository

    async def execute(self, user_id: str) -> PatientConsent | None:
        owner_id = self._validated_user_id(user_id)
        return await self._repository.get_current_consent(
            owner_id, PATIENT_PRIVACY_NOTICE_VERSION
        )

    @staticmethod
    def _validated_user_id(user_id: str) -> str:
        try:
            return str(UUID(user_id))
        except (TypeError, ValueError, AttributeError):
            raise ValueError("Sesi pasien tidak valid.") from None
