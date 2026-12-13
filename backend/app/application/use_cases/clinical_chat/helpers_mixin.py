import asyncio
import inspect
from typing import Dict, List, Optional

from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk


class ClinicalChatHelpersMixin:
    async def _invoke_ai_service(
        self,
        user_message: str,
        context_chunks: List[MedicalKnowledgeChunk],
        history: List[dict],
        screening_context: Optional[dict],
        clinical_context: Optional[dict],
    ) -> str:
        fn = self._gemini_service.generate_clinical_response
        sig = inspect.signature(fn)
        params = sig.parameters
        has_var_kw = any(p.kind == inspect.Parameter.VAR_KEYWORD for p in params.values())

        ai_kwargs: Dict = {
            "user_message": user_message,
            "context_chunks": context_chunks,
            "history": history,
        }
        if screening_context is not None and (has_var_kw or "screening_context" in params):
            ai_kwargs["screening_context"] = screening_context
        if clinical_context is not None and (has_var_kw or "clinical_context" in params):
            ai_kwargs["clinical_context"] = clinical_context

        return await asyncio.to_thread(fn, **ai_kwargs)
