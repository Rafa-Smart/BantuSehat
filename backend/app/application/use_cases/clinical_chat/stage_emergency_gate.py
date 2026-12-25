"""LANGKAH 2: pre-LLM emergency gate (triase deterministik, krisis keselamatan diri, Kode Merah)."""

from typing import TYPE_CHECKING, AsyncIterator, Dict, List

from app.application.dtos.chat_dtos import (
    ChatSuggestedAction,
    ClinicalChatInput,
    ClinicalChatOutput,
)
from app.application.dtos.triage_dtos import TriageEvaluationInput
from app.application.use_cases.clinical_chat.stage_context import extract_patient_history_summary
from app.application.use_cases.clinical_chat.turn_state import ChatTurnState, save_chat_message
from app.domain.entities.medical_knowledge import ClinicalCitation
from app.domain.entities.triage import TriageUrgency
from app.domain.services.crisis_detector import detect_self_harm_crisis

if TYPE_CHECKING:
    from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase

_STEP_LABEL = "Memeriksa tanda bahaya & tingkat kegawatan awal"

CRISIS_REPLY = (
    "🆘 **DUKUNGAN DARURAT KRISIS — KAMU TIDAK SENDIRIAN** 🆘\n\n"
    "Saya mendengar bahwa kamu sedang berada dalam situasi yang sangat berat. "
    "Keselamatanmu adalah yang paling utama saat ini.\n\n"
    "**Langkah Segera:**\n"
    "1. **Hubungi Layanan Darurat Kemenkes 119 (tekan 8)** atau layanan konseling krisis terdekat.\n"
    "2. **Jangan sendirian** — segera hubungi keluarga, sahabat, atau orang terpercaya di dekatmu.\n"
    "3. Jika kamu sudah mengaktifkan kontak darurat Telegram di BantuSehat, "
    "notifikasi darurat akan segera disiapkan dengan hitungan mundur yang bisa dibatalkan."
)


def build_triage_complaint(inp: ClinicalChatInput, history: List[dict] | None = None) -> str:
    history_summary = extract_patient_history_summary(history)
    clarif = "; ".join(f"{ca.question_id}: {ca.answer}" for ca in inp.clarification_answers)
    parts = [p for p in [history_summary, inp.message, clarif] if p]
    return " | ".join(parts)[:4000]


async def _evaluate_triage(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> None:
    inp = state.inp
    triage_input = TriageEvaluationInput(
        user_id=inp.user_id,
        chief_complaint=build_triage_complaint(inp, state.history),
        duration_days=state.effective_duration,
        pain_scale=state.effective_pain,
        consultation_id=inp.consultation_id,
    )
    state.triage_res = await uc._triage_use_case.execute(triage_input)
    state.consultation_id = inp.consultation_id or state.triage_res.session_id
    state.conversation_persisted = bool(state.consultation_id) and state.history_loaded_ok


async def _crisis_events(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> AsyncIterator[Dict]:
    yield state.make_step(
        "triage",
        "Memeriksa keselamatan & tanda krisis darurat",
        "done",
        "Terdeteksi indikasi krisis keselamatan diri — prioritas dukungan darurat 119 (tekan 8).",
    )
    await save_chat_message(
        uc, state, "Respons krisis gagal disimpan ke audit trail (%s).",
        sender="ai", message_text=CRISIS_REPLY, citation_metadata=[],
    )
    yield {
        "type": "final",
        "output": ClinicalChatOutput(
            consultation_id=state.consultation_id,
            reply=CRISIS_REPLY,
            urgency=TriageUrgency.RED,
            is_emergency=True,
            emergency_instruction="Segera hubungi 119 (tekan 8) atau orang terdekat yang Anda percaya.",
            citations=[],
            conversation_persisted=state.conversation_persisted,
            suggested_actions=[
                ChatSuggestedAction(
                    id="call_119_crisis", label="Hubungi 119 (Tekan 8)",
                    kind="emergency_call", tone="danger", href="tel:119",
                ),
                ChatSuggestedAction(
                    id="open_sos_page", label="Buka Halaman Darurat SOS",
                    kind="navigate", tone="secondary", href="/sos",
                ),
            ],
            thinking_steps=list(state.completed_steps),
            deepen_round=state.next_deepen_round,
            crisis_detected=True,
        ),
    }


async def _red_flag_events(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> AsyncIterator[Dict]:
    triage_res = state.triage_res
    yield state.make_step(
        "triage",
        _STEP_LABEL,
        "done",
        "Terdeteksi tanda kedaruratan medis (Kode Merah) — langsung ke protokol 119.",
    )
    emergency_reply = (
        "🚨 **PERINGATAN KEDARURATAN MEDIS (KODE MERAH)** 🚨\n\n"
        f"{triage_res.emergency_instruction}\n\n"
        f"**Tindakan Wajib Segera:**\n{triage_res.recommended_action}\n\n"
        "⚠️ *Jangan menunda atau menunggu keluhan bertambah berat. Segera hubungi fasilitas darurat terdekat.*"
    )
    citations: List[ClinicalCitation] = []
    await save_chat_message(
        uc, state, "Respons darurat gagal disimpan ke audit trail (%s).",
        sender="ai", message_text=emergency_reply, citation_metadata=[],
    )
    yield {
        "type": "final",
        "output": ClinicalChatOutput(
            consultation_id=state.consultation_id,
            reply=emergency_reply,
            urgency=TriageUrgency.RED,
            is_emergency=True,
            emergency_instruction=triage_res.emergency_instruction,
            citations=citations,
            conversation_persisted=state.conversation_persisted,
            suggested_actions=[
                ChatSuggestedAction(
                    id="call_119", label="Hubungi 119 / IGD",
                    kind="emergency_call", tone="danger", href="tel:119",
                ),
                ChatSuggestedAction(
                    id="open_radar_igd", label="Cari Faskes / IGD Terdekat",
                    kind="navigate", tone="secondary", href="/app/radar",
                ),
            ],
            thinking_steps=list(state.completed_steps),
            deepen_round=state.next_deepen_round,
        ),
    }


async def run(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> AsyncIterator[Dict]:
    yield state.make_step(
        "triage",
        _STEP_LABEL,
        "active",
        "Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.",
    )
    await _evaluate_triage(uc, state)
    await save_chat_message(
        uc, state, "Pesan pasien gagal disimpan ke audit trail (%s).",
        sender="user", message_text=state.inp.message, citation_metadata=[],
    )

    # Krisis keselamatan diri didahulukan di atas Kode Merah triase.
    state.crisis_detected = detect_self_harm_crisis(state.inp.message).detected
    if state.crisis_detected or state.triage_res.is_emergency:
        state.finished = True
        events = _crisis_events if state.crisis_detected else _red_flag_events
        async for event in events(uc, state):
            yield event
        return

    urgency_desc = {
        TriageUrgency.GREEN: "Risiko awal rendah (pemantauan mandiri).",
        TriageUrgency.YELLOW: "Perlu perhatian / evaluasi dokter bila menetap.",
        TriageUrgency.UNKNOWN: "Tidak ada tanda darurat; menggali detail gejala.",
    }.get(state.triage_res.urgency, "Tidak ditemukan tanda gawat darurat.")
    yield state.make_step("triage", _STEP_LABEL, "done", urgency_desc)
