from uuid import UUID

from app.domain.entities.patient_consent import PATIENT_PRIVACY_NOTICE_VERSION
from app.domain.repositories.base_patient_consent_repository import (
    BasePatientConsentRepository,
)


class WithdrawPatientConsentUseCase:
    def __init__(self, repository: BasePatientConsentRepository):
        self._repository = repository

    async def execute(self, user_id: str) -> None:
        try:
            owner_id = str(UUID(user_id))
        except (TypeError, ValueError, AttributeError):
            raise ValueError("Sesi pasien tidak valid.") from None
        current = await self._repository.get_current_consent(
            owner_id, PATIENT_PRIVACY_NOTICE_VERSION
        )
        if current is None:
            raise ValueError("Tidak ada persetujuan aktif untuk ditarik.")
        await self._repository.record_withdrawal(
            owner_id, PATIENT_PRIVACY_NOTICE_VERSION
        )
