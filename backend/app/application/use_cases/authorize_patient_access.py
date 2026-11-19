from uuid import UUID
from app.domain.repositories.base_patient_access_repository import BasePatientAccessRepository


class PatientAccessDenied(Exception):
    pass


class AuthorizePatientAccessUseCase:
    def __init__(self, repository: BasePatientAccessRepository):
        self.repository = repository

    async def execute(self, user_id: str, claimed_user_id: str | None = None,
                      consultation_id: str | None = None) -> str:
        if claimed_user_id is not None and claimed_user_id != user_id:
            raise PatientAccessDenied("Identitas pasien tidak sesuai sesi login.")
        if consultation_id is not None:
            try:
                UUID(consultation_id)
            except ValueError:
                raise PatientAccessDenied("Konsultasi tidak tersedia.") from None
            if not await self.repository.owns_consultation(user_id, consultation_id):
                raise PatientAccessDenied("Konsultasi tidak tersedia.")
        return user_id
