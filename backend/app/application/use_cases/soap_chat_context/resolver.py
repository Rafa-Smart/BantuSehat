"""Memuat rekam SOAP dari id, memastikan kepemilikan, lalu mengembalikan konteks chat."""

from datetime import datetime
from typing import Optional

from app.application.dtos.chat_dtos import ScreeningContextDTO
from app.application.use_cases.soap_chat_context.builder import build_soap_chat_context
from app.application.use_cases.soap_chat_context.today_record import LOCAL_TZ, pick_today_record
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

    async def execute_today(self, user_id: str, now: Optional[datetime] = None) -> Optional[ScreeningContextDTO]:
        """Konteks rekam SOAP hari ini milik pasien; None bila belum ada rekam hari ini."""
        records = await self._soap_repo.list_soap_records(user_id, limit=20)
        record = pick_today_record(records, now or datetime.now(LOCAL_TZ))
        return build_soap_chat_context(record) if record else None
