"""LANGKAH 4: generasi respon klinis (+ anti-repetisi mode Dalami, fallback triase aman)."""

from typing import TYPE_CHECKING, AsyncIterator, Dict

from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.use_cases.clinical_chat.citations import sanitize_and_bind_citations
from app.application.use_cases.clinical_chat.follow_up_questions import parse_ai_reply_and_questions
from app.application.use_cases.clinical_chat.turn_state import ChatTurnState, logger
from app.domain.entities.triage import TriageUrgency
from app.domain.services.chat_scope_guard import INJECTION_REPLY, leaks_internal_instructions
from app.domain.services.clinical_context_pack import text_similarity

if TYPE_CHECKING:
    from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase


def serialize_screening_context(inp: ClinicalChatInput) -> dict | None:
    ctx = inp.screening_context
    if ctx is None:
        return None
    payload: dict = {
        "context_type": ctx.context_type,
        "module_id": ctx.module_id,
        "module_title": ctx.module_title,
        "risk_level": ctx.risk_level,
        "score": ctx.score,
        "summary_highlight": ctx.summary_highlight,
        "recommended_scan_tab": ctx.recommended_scan_tab,
        "known_duration_days": ctx.known_duration_days,
        "known_pain_scale": ctx.known_pain_scale,
        "red_flags": list(ctx.red_flags),
        "triggered_rules": list(ctx.triggered_rules),
        "answered_facts": [
            {
                "question_id": fact.question_id,
                "label": fact.label,
                "answer_summary": fact.answer_summary,
            }
            for fact in ctx.answered_facts
        ],
    }
    if ctx.scans:
        payload["scans"] = [
            {
                "tab": scan.tab,
                "label": scan.label,
                **({"status": scan.status} if scan.status else {}),
                **({"urgency": scan.urgency} if scan.urgency else {}),
            }
            for scan in ctx.scans
        ]
    return payload


def build_safe_fallback_reply(inp: ClinicalChatInput, triage_res, limitation: str) -> str:
    """Panduan triase aman dan tetap actionable saat provider AI sedang tidak tersedia."""
    urgency_label = {
        TriageUrgency.GREEN: "Pemantauan mandiri dengan perhatian",
        TriageUrgency.YELLOW: "Evaluasi dokter dalam 24 jam bila keluhan menetap/memburuk",
        TriageUrgency.UNKNOWN: "Pemantauan awal (lengkapi pertanyaan singkat di bawah agar analisis lebih tepat)",
        TriageUrgency.RED: "Darurat; segera hubungi 119 atau menuju IGD",
    }.get(triage_res.urgency, "Pemantauan awal")

    screening_line = ""
    if inp.screening_context is not None:
        if inp.screening_context.context_type in ("early_detection", "scanner"):
            screening_line = (
                f"**Konteks Hasil Deteksi Dini:** {inp.screening_context.module_title}\n"
            )
        else:
            screening_line = (
                f"**Konteks Skrining Aktif:** {inp.screening_context.module_title} "
                f"(Risiko: {inp.screening_context.risk_level})\n"
            )

    return (
        f"Terima kasih sudah menceritakan keluhan Anda. {limitation}\n\n"
        f"{screening_line}"
        f"**Keluhan yang dicatat:** {inp.message.strip()}\n"
        f"**Status kegawatan awal:** {urgency_label}\n\n"
        "**Langkah aman sementara di rumah:**\n"
        "- Istirahat cukup dan jaga asupan cairan (air putih atau oralit bila mual/diare).\n"
        "- Catat perkembangan gejala (suhu tubuh, frekuensi, dan pemicu) untuk ditunjukkan ke dokter.\n"
        "- Hindari mengonsumsi antibiotik atau obat keras tanpa resep dokter.\n\n"
        "**Segera ke IGD / hubungi 119 bila muncul:** sesak napas berat, nyeri dada, "
        "penurunan kesadaran, kejang, muntah terus-menerus, atau perdarahan hebat.\n\n"
        "*Panduan ini bersifat sebagai perkiraan awal, bukan diagnosis medis, dan tidak menggantikan pemeriksaan dokter.*"
    )


def _profile_payload(state: ChatTurnState) -> dict:
    ctx = state.profile_context
    if ctx is None or not ctx.text:
        return {}
    return {"patient_profile": ctx.text}


def _clinical_context_payload(state: ChatTurnState) -> dict:
    return {
        "mode": "deepen" if state.is_deepen else "standard",
        "deepen_round": state.next_deepen_round,
        "known_facts": sorted(state.known_keys),
        "clarification_answers": [
            {
                "question_id": ca.question_id,
                "question": ca.question,
                "answer": ca.answer,
            }
            for ca in state.inp.clarification_answers
        ],
        "previous_ai_reply": state.previous_ai_reply if state.is_deepen else None,
        **_profile_payload(state),
        **({"personal_data": state.inp.personal_data} if state.inp.personal_data else {}),
    }


async def _generate_raw_reply(
    uc: "ConductClinicalChatUseCase",
    state: ChatTurnState,
    screening_payload: dict | None,
    clinical_context_payload: dict,
) -> str:
    """Panggil AI; di mode Dalami ulangi sekali dengan novelty_retry bila jawaban mirip sebelumnya."""
    raw_ai_reply = await uc._invoke_ai_service(
        user_message=state.inp.message,
        context_chunks=state.matched_chunks,
        history=state.history,
        screening_context=screening_payload,
        clinical_context=clinical_context_payload,
    )
    previous_ai_reply = state.previous_ai_reply
    if state.is_deepen and previous_ai_reply and text_similarity(raw_ai_reply, previous_ai_reply) >= 0.60:
        retry_context = dict(clinical_context_payload)
        retry_context["novelty_retry"] = True
        try:
            retried = await uc._invoke_ai_service(
                user_message=state.inp.message,
                context_chunks=state.matched_chunks,
                history=state.history,
                screening_context=screening_payload,
                clinical_context=retry_context,
            )
            if retried and retried.strip():
                raw_ai_reply = retried
        except Exception as retry_exc:
            logger.info("Retry novelty Dalami dilewati (%s).", type(retry_exc).__name__)
    return raw_ai_reply


async def _compose_reply(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> None:
    screening_payload = serialize_screening_context(state.inp)
    clinical_context_payload = _clinical_context_payload(state)
    try:
        raw_ai_reply = await _generate_raw_reply(uc, state, screening_payload, clinical_context_payload)
        parsed_text, state.extracted_questions = parse_ai_reply_and_questions(raw_ai_reply)
        state.ai_reply, state.used_chunks = sanitize_and_bind_citations(parsed_text, state.matched_chunks)
        if leaks_internal_instructions(state.ai_reply):
            logger.warning("Jawaban AI membocorkan instruksi internal; diganti penolakan aman.")
            state.ai_reply, state.used_chunks, state.extracted_questions = INJECTION_REPLY, [], []
        if not state.ai_reply:
            limitation = (
                "Rujukan klinis belum dapat dimuat saat ini."
                if state.retrieval_unavailable
                else "Panduan sementara disusun dari data awal yang tersedia."
            )
            state.ai_reply = build_safe_fallback_reply(state.inp, state.triage_res, limitation)
            state.used_chunks = []
    except Exception as exc:
        logger.info("Jawaban berbasis AI tidak tersedia (%s); memakai panduan triase aman.", type(exc).__name__)
        limitation = (
            "Layanan analisis AI sedang sibuk; berikut panduan awal yang tetap aman untuk Anda ikuti."
        )
        state.ai_reply = build_safe_fallback_reply(state.inp, state.triage_res, limitation)
        state.used_chunks = []
        state.extracted_questions = []


async def run(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> AsyncIterator[Dict]:
    state.analysis_label = (
        f"Mendalami analisis & kemungkinan diferensial (ronde {state.next_deepen_round})"
        if state.is_deepen
        else "Menganalisis keluhan & menyusun panduan aman"
    )
    yield state.make_step(
        "analysis",
        state.analysis_label,
        "active",
        "Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.",
    )
    await _compose_reply(uc, state)
    yield state.make_step(
        "analysis",
        state.analysis_label,
        "done",
        f"Jawaban selesai disusun dengan {len(state.used_chunks)} sitasi terverifikasi."
        if state.used_chunks
        else "Penilaian awal, langkah aman di rumah, dan tanda bahaya siap.",
    )
