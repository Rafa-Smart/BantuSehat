from uuid import UUID

from app.domain.repositories.base_patient_account_repository import (
    BasePatientAccountRepository,
)


class DeletePatientAccountUseCase:
    """Delete private scan files first, then Auth and cascading patient rows."""

    def __init__(self, repository: BasePatientAccountRepository):
        self._repository = repository

    async def execute(self, user_id: str) -> None:
        try:
            owner_id = str(UUID(user_id))
        except (ValueError, TypeError, AttributeError):
            raise ValueError("Sesi pasien tidak valid.") from None

        paths = await self._repository.list_medical_scan_paths(owner_id)
        for offset in range(0, len(paths), 100):
            await self._repository.delete_medical_scan_paths(paths[offset:offset + 100])

        cleanup_shares = getattr(self._repository, "delete_soap_shares_and_doctor_copies", None)
        if cleanup_shares is not None:
            await cleanup_shares(owner_id)

        # Auth deletion is deliberately last: FK cascades remove patient rows,
        # while a failure before this point leaves the account retryable.
        await self._repository.delete_auth_user(owner_id)
