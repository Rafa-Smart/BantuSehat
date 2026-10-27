from dataclasses import dataclass, field
from typing import List, Optional
from app.domain.entities.triage import TriageUrgency
from app.domain.entities.medical_knowledge import ClinicalCitation

@dataclass(frozen=True)
class ClinicalChatInput:
    user_id: str
    message: str
    consultation_id: Optional[str] = None
    duration_days: int = 1
    pain_scale: int = 0

@dataclass(frozen=True)
class ClinicalChatOutput:
    consultation_id: str
    reply: str
    urgency: TriageUrgency
    is_emergency: bool
    emergency_instruction: Optional[str]
    citations: List[ClinicalCitation]
