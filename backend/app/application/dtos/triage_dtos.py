from dataclasses import dataclass
from typing import List, Optional
from app.domain.entities.triage import TriageUrgency

@dataclass
class TriageEvaluationInput:
    user_id: str
    chief_complaint: str
    duration_days: Optional[int] = None
    pain_scale: Optional[int] = None        # 0-10, only when explicitly reported
    additional_symptoms: Optional[str] = None
    consultation_id: Optional[str] = None

@dataclass
class TriageEvaluationOutput:
    chief_complaint: str
    urgency: TriageUrgency
    is_emergency: bool
    emergency_instruction: Optional[str]
    cited_guidelines: List[str]
    recommended_action: str
    session_id: Optional[str] = None
