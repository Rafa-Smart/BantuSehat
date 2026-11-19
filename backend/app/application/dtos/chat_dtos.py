from dataclasses import dataclass, field
from typing import List, Optional
from app.domain.entities.medical_knowledge import ClinicalChatMessage
from app.domain.entities.clinical_chat_session_status import ClinicalChatSessionStatus
from app.domain.entities.triage import TriageUrgency
from app.domain.entities.medical_knowledge import ClinicalCitation

@dataclass(frozen=True)
class ClinicalChatInput:
    user_id: str
    message: str
    consultation_id: Optional[str] = None
    duration_days: Optional[int] = None
    pain_scale: Optional[int] = None

@dataclass(frozen=True)
class ClinicalChatOutput:
    consultation_id: Optional[str]
    reply: str
    urgency: TriageUrgency
    is_emergency: bool
    emergency_instruction: Optional[str]
    citations: List[ClinicalCitation]
    conversation_persisted: bool = False


@dataclass(frozen=True)
class ClinicalChatHistoryOutput:
    consultation_id: str
    messages: List[ClinicalChatMessage]
    status: ClinicalChatSessionStatus
