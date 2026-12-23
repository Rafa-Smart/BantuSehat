"""LANGKAH 6: draf pengingat obat dari niat pengguna (hanya bila diminta; tidak menulis data)."""

from typing import TYPE_CHECKING, AsyncIterator, Dict

from app.application.use_cases.clinical_chat.turn_state import ChatTurnState

if TYPE_CHECKING:
    from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase

_STEP_LABEL = "Menyiapkan draf pengingat obat"


async def run(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> AsyncIterator[Dict]:
    if uc._reminder_drafts is None:
        return
    state.reminder_drafts = await uc._reminder_drafts.execute(state.inp.message)
    if not state.reminder_drafts:
        return
    yield state.make_step(
        "reminder_draft",
        _STEP_LABEL,
        "done",
        f"{len(state.reminder_drafts)} draf pengingat siap diperiksa pengguna.",
    )
