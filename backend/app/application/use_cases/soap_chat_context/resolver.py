"""Memuat rekam SOAP dari id, memastikan kepemilikan, lalu mengembalikan konteks chat."""

from app.application.dtos.chat_dtos import ScreeningContextDTO
from app.application.use_cases.soap_chat_context.builder import build_soap_chat_context
from app.domain.repositories.base_soap_repository import BaseSoapRepository


class ResolveSoapChatContextUseCase:
    def __init__(self, soap_repo: BaseSoapRepository) -> None:
        self._soap_repo = soap_repo

    async def execute(self, user_id: str, record_id: str) -> ScreeningContextDTO:
        record = await self._soap_repo.get_soap_record(record_id)
        if record is None:
            raise ValueError("Dokumen SOAP untuk konteks chat tidak ditemukan.")
        if record.user_id != user_id:
            raise PermissionError("Akses ditolak: rekam SOAP ini bukan milik Anda.")
        return build_soap_chat_context(record)
