from app.domain.repositories.base_screening_repository import BaseScreeningRepository


class DeleteScreeningRecordUseCase:
    """Use case untuk menghapus satu rekam riwayat skrining mandiri pasien (UU PDP Right to Erasure)."""

    def __init__(self, repository: BaseScreeningRepository):
        self._repository = repository

    async def execute(self, record_id: str, user_id: str) -> bool:
        if not record_id or not record_id.strip():
            raise ValueError("ID rekam skrining tidak valid.")
        if not user_id or not user_id.strip():
            raise ValueError("Identitas pasien diperlukan.")

        return await self._repository.delete_record(record_id.strip(), user_id.strip())
