"""LANGKAH 1: konteks keluhan & skrining (riwayat sesi, fakta yang sudah diketahui)."""

from typing import TYPE_CHECKING, AsyncIterator, Dict, List, Optional, Set, Tuple

from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.use_cases.clinical_chat.turn_state import ChatTurnState, logger
from app.domain.services.clinical_context_pack import detect_fact_keys

if TYPE_CHECKING:
    from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase

_STEP_LABEL = "Membaca konteks keluhan & hasil skrining"


def is_deepen_message(message: str) -> bool:
    lowered = (message or "").strip().lower()
    return lowered.startswith("saya ingin mendalami penyebab keluhan ini") or lowered.startswith(
        "dalami analisis"
    )


def last_ai_reply(history: List[dict]) -> Optional[str]:
    for item in reversed(history):
        if item.get("role") == "model" and str(item.get("text", "")).strip():
            return str(item["text"]).strip()
    return None


def collect_known_context(
    inp: ClinicalChatInput,
    history: List[dict],
    effective_duration: Optional[int],
    effective_pain: Optional[int],
) -> Tuple[Set[str], Set[str], List[str]]:
    fact_texts: List[str] = []
    known_texts: List[str] = []
    asked_keys: Set[str] = set()

    if effective_duration is not None:
        fact_texts.append("durasi")
    if effective_pain is not None:
        fact_texts.append("skala nyeri")

    # The current patient message is already known at this turn. Omitting
    # it makes the fallback interviewer ask for details just supplied.
    fact_texts.append(inp.message)

    if inp.screening_context is not None:
        for fact in inp.screening_context.answered_facts:
            fact_texts.append(f"{fact.question_id} {fact.label or ''} {fact.answer_summary}")
            if fact.label:
                known_texts.append(fact.label)

    for ca in inp.clarification_answers:
        fact_texts.append(f"{ca.question_id} {ca.question or ''} {ca.answer}")
        asked_keys.add(ca.question_id.lower())
        if ca.question:
            known_texts.append(ca.question)

    for msg in history:
        if msg.get("role") == "user":
            fact_texts.append(str(msg.get("text", "")))

    known_keys = detect_fact_keys(fact_texts)
    return known_keys, asked_keys, known_texts


def resolve_effective_parameters(inp: ClinicalChatInput) -> Tuple[int | None, int | None]:
    ctx = inp.screening_context
    duration = inp.duration_days
    if duration is None and ctx is not None:
        duration = ctx.known_duration_days
    pain = inp.pain_scale
    if pain is None and ctx is not None:
        pain = ctx.known_pain_scale
    return duration, pain


def extract_patient_history_summary(history: List[dict] | None) -> str:
    if not history:
        return ""
    patient_turns = [
        str(item.get("text", "")).strip()
        for item in history
        if item.get("role") == "user" and str(item.get("text", "")).strip()
    ]
    meaningful = [
        t for t in patient_turns
        if not t.lower().startswith("saya ingin mendalami penyebab keluhan ini")
        and not t.lower().startswith("dalami analisis")
    ]
    selected = meaningful[-3:] if meaningful else patient_turns[-2:]
    return " | ".join(selected)


async def _load_history(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> None:
    inp = state.inp
    if not inp.consultation_id:
        return
    try:
        previous_messages = await uc._knowledge_repo.get_consultation_messages(inp.consultation_id)
        state.history = [
            {
                "role": "user" if message.sender == "user" else "model",
                "text": message.message_text[:1000],
            }
            for message in previous_messages[-12:]
        ]
    except Exception as exc:
        logger.warning("Riwayat chat tidak tersedia (%s).", type(exc).__name__)
        state.history_loaded_ok = False


def _context_detail(inp: ClinicalChatInput, history: List[dict]) -> str:
    context_parts = []
    if inp.screening_context is not None:
        if inp.screening_context.context_type in ("early_detection", "scanner"):
            context_parts.append(
                f"Hasil Deteksi Dini: {inp.screening_context.module_title}"
            )
        else:
            context_parts.append(
                f"Skrining {inp.screening_context.module_title} (risiko {inp.screening_context.risk_level})"
            )
    if inp.clarification_answers:
        context_parts.append(f"{len(inp.clarification_answers)} jawaban klarifikasi")
    if history:
        context_parts.append(f"{len(history)} pesan sebelumnya")
    return (
        ", ".join(context_parts)
        if context_parts
        else "Keluhan baru dari pasien siap dianalisis."
    )


async def run(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> AsyncIterator[Dict]:
    inp = state.inp
    state.is_deepen = inp.mode == "deepen" or is_deepen_message(inp.message)
    state.next_deepen_round = max(1, inp.deepen_round) if state.is_deepen else 0

    yield state.make_step(
        "context",
        _STEP_LABEL,
        "active",
        "Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.",
    )

    state.effective_duration, state.effective_pain = resolve_effective_parameters(inp)
    await _load_history(uc, state)
    state.known_keys, state.asked_keys, state.known_texts = collect_known_context(
        inp, state.history, state.effective_duration, state.effective_pain
    )
    state.previous_ai_reply = last_ai_reply(state.history)

    yield state.make_step("context", _STEP_LABEL, "done", _context_detail(inp, state.history))
