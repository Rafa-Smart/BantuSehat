"""Mutable per-turn state shared by the clinical chat stages."""

import logging
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Dict, List, Optional, Set, Tuple

from app.application.dtos.chat_dtos import (
    ChatFollowUpQuestion,
    ChatSuggestedAction,
    ChatThinkingStep,
    ClinicalChatInput,
)
from app.application.dtos.triage_dtos import TriageEvaluationOutput
from app.domain.entities.medical_knowledge import ClinicalCitation, MedicalKnowledgeChunk
from app.domain.entities.reminder_draft import ReminderDraft
from app.domain.services.chat_profile_context import ChatProfileContext

if TYPE_CHECKING:
    from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase

# Stages log under the use case's original logger name so log routing stays unchanged.
logger = logging.getLogger("app.application.use_cases.conduct_clinical_chat")


@dataclass
class ChatTurnState:
    inp: ClinicalChatInput
    is_deepen: bool = False
    next_deepen_round: int = 0
    completed_steps: List[ChatThinkingStep] = field(default_factory=list)
    # LANGKAH 1: konteks keluhan & skrining
    effective_duration: Optional[int] = None
    effective_pain: Optional[int] = None
    history: List[dict] = field(default_factory=list)
    history_loaded_ok: bool = True
    known_keys: Set[str] = field(default_factory=set)
    asked_keys: Set[str] = field(default_factory=set)
    known_texts: List[str] = field(default_factory=list)
    previous_ai_reply: Optional[str] = None
    profile_context: Optional[ChatProfileContext] = None
    profile_status: str = "skipped"
    known_sources: Dict[str, str] = field(default_factory=dict)
    dropped_questions: List[Tuple[str, str]] = field(default_factory=list)
    # LANGKAH 2: triase & krisis
    triage_res: Optional[TriageEvaluationOutput] = None
    consultation_id: Optional[str] = None
    conversation_persisted: bool = False
    crisis_detected: bool = False
    # LANGKAH 3: RAG
    matched_chunks: List[MedicalKnowledgeChunk] = field(default_factory=list)
    retrieval_unavailable: bool = False
    # LANGKAH 4: balasan AI
    analysis_label: str = ""
    ai_reply: str = ""
    extracted_questions: List[ChatFollowUpQuestion] = field(default_factory=list)
    used_chunks: List[MedicalKnowledgeChunk] = field(default_factory=list)
    # LANGKAH 5 & sitasi
    follow_up_questions: List[ChatFollowUpQuestion] = field(default_factory=list)
    suggested_actions: List[ChatSuggestedAction] = field(default_factory=list)
    reminder_drafts: List[ReminderDraft] = field(default_factory=list)
    citations: List[ClinicalCitation] = field(default_factory=list)
    finished: bool = False

    def make_step(self, step_id: str, label: str, status: str, detail: Optional[str] = None) -> Dict:
        step = ChatThinkingStep(id=step_id, label=label, status=status, detail=detail)
        if status == "done":
            self.completed_steps.append(step)
        return {"type": "step", "step": step}


async def save_chat_message(
    uc: "ConductClinicalChatUseCase",
    state: ChatTurnState,
    failure_log: str,
    **kwargs,
) -> None:
    """Persist one message when the turn has a consultation; mark the turn unpersisted on failure."""
    if not state.consultation_id:
        return
    try:
        await uc._knowledge_repo.save_chat_message(consultation_id=state.consultation_id, **kwargs)
    except Exception as exc:
        logger.warning(failure_log, type(exc).__name__)
        state.conversation_persisted = False
