from dataclasses import dataclass
from typing import List, Optional
from app.domain.entities.triage import TriageUrgency

@dataclass
class TriageEvaluationInput:
    user_id: str
    chief_complaint: str
    duration_days: int = 1
    pain_scale: int = 1                     # 1-10
    additional_symptoms: Optional[str] = None

@dataclass
class TriageEvaluationOutput:
    chief_complaint: str
    urgency: TriageUrgency
    is_emergency: bool
    emergency_instruction: Optional[str]
    cited_guidelines: List[str]
    recommended_action: str
    session_id: Optional[str] = None
