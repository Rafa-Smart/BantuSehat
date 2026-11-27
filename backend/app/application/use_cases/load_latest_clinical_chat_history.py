from typing import Optional

from app.application.dtos.chat_dtos import ClinicalChatHistoryOutput
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository


class LoadLatestClinicalChatHistoryUseCase:
    def __init__(self, knowledge_repository: BaseKnowledgeRepository):
        self._knowledge_repository = knowledge_repository

    async def list_conversations(self, user_id: str) -> list[dict]:
        return await self._knowledge_repository.list_user_consultations(user_id)

    async def execute(
        self, user_id: str, consultation_id: Optional[str] = None
    ) -> Optional[ClinicalChatHistoryOutput]:
        consultation_id = consultation_id or await self._knowledge_repository.get_latest_consultation_id(user_id)
        if consultation_id is None:
            return None
        messages = await self._knowledge_repository.get_consultation_messages(consultation_id)
        if not messages:
            return None
        status = await self._knowledge_repository.get_consultation_status(
            consultation_id, user_id
        )
        if status is None:
            return None
        return ClinicalChatHistoryOutput(
            consultation_id=consultation_id,
            messages=messages,
            status=status,
        )
