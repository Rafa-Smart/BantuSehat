from dataclasses import replace
from typing import Any, AsyncIterator, Dict, Optional

from app.application.dtos.chat_dtos import ClinicalChatInput, ClinicalChatOutput
from app.application.use_cases.clinical_chat import (
    citations,
    stage_context,
    stage_emergency_gate,
    stage_follow_up,
    stage_generation,
    stage_reminder_draft,
    stage_retrieval,
    stage_scope_guard,
)
from app.application.use_cases.clinical_chat.helpers_mixin import ClinicalChatHelpersMixin
from app.application.use_cases.clinical_chat.turn_state import ChatTurnState
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.application.use_cases.result_chat_context import ResolveResultChatContextUseCase, merge_result_into_context
from app.application.use_cases.soap_chat_context import (
    ResolveSoapChatContextUseCase,
    merge_soap_into_context,
)
from app.application.use_cases.propose_reminder_draft import ProposeReminderDraftUseCase
from app.application.use_cases.soap_chat_context.group_resolver import ResolveSoapGroupChatContextUseCase
from app.domain.repositories.base_clinical_ai_service import BaseClinicalAIService
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.domain.repositories.base_triage_repository import BaseTriageRepository

# LANGKAH 1..5, dijalankan berurutan; tahap darurat/krisis dan pagar topik dapat mengakhiri giliran lebih awal.
_STAGES = (
    stage_context,
    stage_emergency_gate,
    stage_scope_guard,
    stage_retrieval,
    stage_generation,
    stage_follow_up,
    stage_reminder_draft,
)


class ConductClinicalChatUseCase(ClinicalChatHelpersMixin):
    """
    Fat Use Case: Mengorkestrasi anamnesis klinis multi-turn terpercaya:
    1. Context Pack & Dedup: Menggabungkan hasil skrining, klarifikasi sebelumnya, dan riwayat chat.
    2. Pre-LLM Emergency Gate: Intersepsi tanda bahaya vital (Ambulans 119) tanpa latensi LLM.
    3. Hybrid RAG Retrieval: Mencari referensi panduan praktik klinis KMK 1186/2022 (threshold bertahap).
    4. Grounded LLM Generation: Memberikan rekomendasi medis empatik, mode Dalami (anti-ulang),
       dan pertanyaan klarifikasi interaktif tanpa pernah menolak "data belum cukup".
    5. Progressive Thinking Steps & Audit Trail Persistence.
    """

    def __init__(
        self,
        triage_use_case: EvaluateTriageUseCase,
        knowledge_repo: BaseKnowledgeRepository,
        triage_repo: BaseTriageRepository,
        gemini_service: BaseClinicalAIService,
        profile_repository: Optional[Any] = None,
        soap_context_resolver: Optional[ResolveSoapChatContextUseCase] = None,
        soap_group_context_resolver: Optional[ResolveSoapGroupChatContextUseCase] = None,
        reminder_drafts: Optional[ProposeReminderDraftUseCase] = None,
        result_context_resolver: Optional[ResolveResultChatContextUseCase] = None,
    ):
        self._reminder_drafts = reminder_drafts
        self._triage_use_case = triage_use_case
        self._knowledge_repo = knowledge_repo
        self._triage_repo = triage_repo
        self._gemini_service = gemini_service
        self._profile_repository = profile_repository
        self._soap_context_resolver = soap_context_resolver
        self._soap_group_context_resolver = soap_group_context_resolver
        self._result_context_resolver = result_context_resolver

    async def execute(self, inp: ClinicalChatInput) -> ClinicalChatOutput:
        final_output: Optional[ClinicalChatOutput] = None
        async for event in self.execute_stream(inp):
            if event["type"] == "final":
                final_output = event["output"]
        if final_output is None:
            raise RuntimeError("Alur chat klinis selesai tanpa menghasilkan output.")
        return final_output

    async def _with_result_context(self, inp: ClinicalChatInput) -> ClinicalChatInput:
        """Hasil wawancara/deteksi dini/pemindaian yang dibuka lewat tombol konsultasi, dimuat lengkap."""
        sources = inp.result_sources
        if self._result_context_resolver is None or sources is None or sources.is_empty():
            return inp
        try:
            result = await self._result_context_resolver.execute(inp.user_id, sources)
        except ValueError:
            # Hasil sudah tidak ada (mis. dihapus): chat tetap jalan tanpa konteks itu.
            # PermissionError (rekam milik akun lain) sengaja tidak ditangkap.
            return inp
        if result is None:
            return inp
        return replace(inp, screening_context=merge_result_into_context(inp.screening_context, result))

    async def _with_soap_context(self, inp: ClinicalChatInput) -> ClinicalChatInput:
        """Muat hanya rekam/grup SOAP yang dipilih pasien lalu gabungkan ke konteks.

        Tidak ada konteks implisit: tanpa id terkirim, chat berjalan tanpa SOAP (bukan "rekam hari ini").
        """
        if (inp.soap_group_ids or inp.soap_record_ids) and self._soap_group_context_resolver is not None:
            group_context = await self._soap_group_context_resolver.execute(
                inp.user_id,
                inp.soap_group_ids or [],
                inp.soap_record_ids or [],
            )
            if group_context is None:
                return inp
            return replace(
                inp,
                screening_context=merge_soap_into_context(inp.screening_context, group_context),
            )
        if self._soap_context_resolver is None or not inp.soap_record_id:
            return inp
        soap_context = await self._soap_context_resolver.execute(inp.user_id, inp.soap_record_id)
        return replace(
            inp,
            screening_context=merge_soap_into_context(inp.screening_context, soap_context),
        )

    async def execute_stream(self, inp: ClinicalChatInput) -> AsyncIterator[Dict]:
        """Menjalankan alur anamnesis klinis sambil memancarkan progres langkah berpikir."""
        if not inp.message.strip():
            raise ValueError("Pesan keluhan tidak boleh kosong.")
        if len(inp.message) > 4000:
            raise ValueError("Pesan keluhan maksimal 4.000 karakter.")
        inp = await self._with_result_context(inp)
        inp = await self._with_soap_context(inp)

        state = ChatTurnState(inp=inp)
        for stage in _STAGES:
            async for event in stage.run(self, state):
                yield event
            if state.finished:
                return

        # PARSING & FORMATTING SITASI + audit trail balasan asisten
        await citations.run(self, state)
        yield {"type": "final", "output": _final_output(state)}


def _final_output(state: ChatTurnState) -> ClinicalChatOutput:
    return ClinicalChatOutput(
        consultation_id=state.consultation_id,
        reply=state.ai_reply,
        urgency=state.triage_res.urgency,
        is_emergency=False,
        emergency_instruction=None,
        citations=state.citations,
        conversation_persisted=state.conversation_persisted,
        suggested_actions=state.suggested_actions,
        follow_up_questions=state.follow_up_questions,
        reminder_drafts=state.reminder_drafts,
        thinking_steps=list(state.completed_steps),
        deepen_round=state.next_deepen_round,
    )
