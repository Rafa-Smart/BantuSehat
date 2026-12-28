"""LANGKAH 2b: pagar topik (tolak injeksi prompt & topik di luar kesehatan) sebelum retrieval dan AI."""

from typing import TYPE_CHECKING, AsyncIterator, Dict

from app.application.dtos.chat_dtos import ClinicalChatOutput
from app.application.use_cases.clinical_chat.turn_state import ChatTurnState, save_chat_message
from app.domain.services.chat_scope_guard import check_chat_scope

if TYPE_CHECKING:
    from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase

_STEP_LABEL = "Memeriksa cakupan topik pesan"


async def run(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> AsyncIterator[Dict]:
    verdict = check_chat_scope(state.inp.message)
    if verdict.allowed:
        return
    state.finished = True
    yield state.make_step(
        "scope", _STEP_LABEL, "done",
        "Pesan di luar topik kesehatan atau berusaha mengubah aturan; dijawab tanpa memanggil AI.",
    )
    await save_chat_message(
        uc, state, "Respons pagar topik gagal disimpan ke audit trail (%s).",
        sender="ai", message_text=verdict.reply, citation_metadata=[],
    )
    yield {
        "type": "final",
        "output": ClinicalChatOutput(
            consultation_id=state.consultation_id,
            reply=verdict.reply,
            urgency=state.triage_res.urgency,
            is_emergency=False,
            emergency_instruction=None,
            citations=[],
            conversation_persisted=state.conversation_persisted,
            thinking_steps=list(state.completed_steps),
            deepen_round=state.next_deepen_round,
        ),
    }
