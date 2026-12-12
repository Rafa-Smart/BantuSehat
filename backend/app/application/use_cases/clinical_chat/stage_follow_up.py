"""LANGKAH 5: klarifikasi deduplikasi & langkah lanjutan."""

from typing import TYPE_CHECKING, AsyncIterator, Dict

from app.application.use_cases.clinical_chat.follow_up_questions import (
    augment_and_dedup_follow_up_questions,
)
from app.application.use_cases.clinical_chat.suggested_actions import build_suggested_actions
from app.application.use_cases.clinical_chat.turn_state import ChatTurnState
from app.domain.services.clinical_context_pack import drop_known_questions

if TYPE_CHECKING:
    from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase

_STEP_LABEL = "Menyiapkan klarifikasi interaktif & langkah lanjutan"


def _clarification_detail(state: ChatTurnState) -> str:
    count = len(state.follow_up_questions)
    base = (
        f"Menyiapkan {count} pertanyaan klarifikasi cepat (tanpa duplikasi)."
        if count
        else "Data sudah memadai; rekomendasi tindak lanjut siap."
    )
    if not state.dropped_questions:
        return base
    sources = sorted({source for _, source in state.dropped_questions})
    return f"{base} {len(state.dropped_questions)} pertanyaan dilewati karena sudah diketahui dari {', '.join(sources)}."


async def run(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> AsyncIterator[Dict]:
    yield state.make_step(
        "clarification",
        _STEP_LABEL,
        "active",
        "Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.",
    )

    state.extracted_questions, state.dropped_questions = drop_known_questions(
        state.extracted_questions, state.known_sources, state.asked_keys
    )
    state.follow_up_questions = augment_and_dedup_follow_up_questions(
        state.inp,
        state.extracted_questions,
        known_keys=state.known_keys,
        asked_keys=state.asked_keys,
        known_texts=state.known_texts,
        effective_duration=state.effective_duration,
        effective_pain=state.effective_pain,
        triage_urgency=state.triage_res.urgency,
    )
    state.suggested_actions = build_suggested_actions(
        state.inp,
        current_deepen_round=state.next_deepen_round,
    )

    clarif_detail = _clarification_detail(state)
    yield state.make_step("clarification", _STEP_LABEL, "done", clarif_detail)
