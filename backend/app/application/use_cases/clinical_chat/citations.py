"""Blok sitasi: pengikatan [R#] ke rujukan, format sitasi, dan persistensi balasan asisten."""

import re
from typing import TYPE_CHECKING, List, Tuple

from app.application.use_cases.clinical_chat.turn_state import ChatTurnState, save_chat_message
from app.domain.entities.medical_knowledge import ClinicalCitation, MedicalKnowledgeChunk

if TYPE_CHECKING:
    from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase


def sanitize_and_bind_citations(
    text: str,
    matched_chunks: List[MedicalKnowledgeChunk],
) -> Tuple[str, List[MedicalKnowledgeChunk]]:
    # The model is never allowed to invent clickable source URLs.
    allowed_urls = {c.source_url for c in matched_chunks}
    cleaned = re.sub(
        r"\[([^\]]+)\]\((https?://[^)]+)\)",
        lambda m: m.group(1) if m.group(2) not in allowed_urls else m.group(1),
        text,
    )
    cleaned = re.sub(r"https?://\S+", "", cleaned).strip()

    if not matched_chunks:
        return re.sub(r"\[R\d+\]", "", cleaned).strip(), []

    cited_indices: List[int] = []
    for raw_index in re.findall(r"\[R(\d+)\]", cleaned):
        idx = int(raw_index) - 1
        if 0 <= idx < len(matched_chunks) and idx not in cited_indices:
            cited_indices.append(idx)

    if not cited_indices:
        # Pertahankan jawaban AI yang baik, tapi JANGAN klaim sitasi yang tidak dirujuk.
        return re.sub(r"\[R\d+\]", "", cleaned).strip(), []

    citation_numbers = {
        original_index + 1: display_index + 1
        for display_index, original_index in enumerate(cited_indices)
    }
    renumbered = re.sub(
        r"\[R(\d+)\]",
        lambda m: (
            f"[R{citation_numbers[int(m.group(1))]}]"
            if int(m.group(1)) in citation_numbers
            else ""
        ),
        cleaned,
    )
    return renumbered.strip(), [matched_chunks[i] for i in cited_indices]


def _interaction_metadata(state: ChatTurnState) -> dict:
    return {
        "follow_up_questions": [
            {
                "id": q.id, "question": q.question,
                "options": list(q.options), "allow_custom": q.allow_custom,
                "custom_placeholder": q.custom_placeholder,
                "input_type": q.input_type,
            }
            for q in state.follow_up_questions
        ],
        "suggested_actions": [
            {
                "id": a.id, "label": a.label, "kind": a.kind,
                "tone": a.tone, "reply_text": a.reply_text,
                "patch_pain_scale": a.patch_pain_scale,
                "patch_duration_days": a.patch_duration_days,
                "href": a.href, "deepen_round": a.deepen_round,
            }
            for a in state.suggested_actions
        ],
        "deepen_round": state.next_deepen_round,
        **_reminder_draft_metadata(state),
    }


def _reminder_draft_metadata(state: ChatTurnState) -> dict:
    """Kunci hanya ditulis bila ada draf, agar giliran biasa tidak berubah."""
    if not state.reminder_drafts:
        return {}
    return {
        "reminder_drafts": [
            {
                "name": d.name, "matched_name": d.matched_name, "bpom_ref": d.bpom_ref,
                "times": list(d.times), "missing": list(d.missing), "verified": d.verified,
                "start_offset_days": d.start_offset_days, "duration_days": d.duration_days,
            }
            for d in state.reminder_drafts
        ]
    }


async def run(uc: "ConductClinicalChatUseCase", state: ChatTurnState) -> None:
    """Format sitasi dari rujukan yang benar-benar dikutip lalu simpan balasan asisten."""
    state.citations = [
        ClinicalCitation(
            source_title=c.source_title,
            source_chapter=c.source_chapter,
            page_number=c.page_number,
            source_url=c.source_url,
        )
        for c in state.used_chunks
    ]
    await save_chat_message(
        uc, state, "Respons asisten gagal disimpan ke audit trail (%s).",
        sender="ai",
        message_text=state.ai_reply,
        citation_metadata=[
            {
                "source_title": c.source_title,
                "source_chapter": c.source_chapter,
                "page_number": c.page_number,
                "source_url": c.source_url,
            }
            for c in state.citations
        ],
        interaction_metadata=_interaction_metadata(state),
    )
