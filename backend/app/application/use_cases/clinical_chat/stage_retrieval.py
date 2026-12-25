"""LANGKAH 3: retrieval pengetahuan klinis (RAG KMK 1186/2022, threshold bertahap)."""

import asyncio
from typing import TYPE_CHECKING, AsyncIterator, Dict, List

from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.use_cases.clinical_chat.stage_context import extract_patient_history_summary
from app.application.use_cases.clinical_chat.turn_state import ChatTurnState, logger

if TYPE_CHECKING:
    from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase

_STEP_LABEL = "Mencari rujukan klinis Kemenkes & WHO"


def build_rag_query(
    inp: ClinicalChatInput,
    history: List[dict] | None = None,
    is_deepen: bool = False,
) -> str:
    ctx = inp.screening_context
    history_summary = extract_patient_history_summary(history)
    parts: List[str] = []
    if ctx is not None:
        parts.append(ctx.module_title)
        if ctx.risk_level and ctx.context_type == "screening":
            parts.append(f"Risiko {ctx.risk_level}")
        if ctx.summary_highlight:
            parts.append(ctx.summary_highlight)
        if ctx.scans:
            parts.append("; ".join(scan.label for scan in ctx.scans[:5]))
    if history_summary:
        parts.append(history_summary)
    if inp.clarification_answers:
        parts.append("; ".join(ca.answer for ca in inp.clarification_answers))
    parts.append(inp.message)
    if is_deepen:
        parts.append("diagnosis banding tanda bahaya tatalaksana awal")
    return ". ".join(part.strip() for part in parts if part and part.strip())[:4000]


async def _match_chunks(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> None:
    rag_query = build_rag_query(state.inp, state.history, is_deepen=state.is_deepen)
    try:
        query_vec = await asyncio.to_thread(uc._gemini_service.generate_embedding, rag_query)
        state.matched_chunks = await uc._knowledge_repo.match_guidelines(
            query_embedding=query_vec,
            match_threshold=0.65,
            match_count=4,
        )
        if not state.matched_chunks:
            state.matched_chunks = await uc._knowledge_repo.match_guidelines(
                query_embedding=query_vec,
                match_threshold=0.50,
                match_count=4,
            )
    except Exception as exc:
        logger.warning("Rujukan klinis gagal dimuat (%s).", type(exc).__name__)
        state.matched_chunks = []
        state.retrieval_unavailable = True


async def run(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> AsyncIterator[Dict]:
    yield state.make_step(
        "knowledge",
        _STEP_LABEL,
        "active",
        "Menyelaraskan keluhan dengan panduan praktik klinis resmi.",
    )
    await _match_chunks(uc, state)
    knowledge_detail = (
        f"Menemukan {len(state.matched_chunks)} rujukan klinis yang relevan."
        if state.matched_chunks
        else "Belum ada rujukan spesifik; menyusun panduan awal yang aman & pertanyaan klarifikasi."
    )
    yield state.make_step("knowledge", _STEP_LABEL, "done", knowledge_detail)
