from dataclasses import dataclass
from typing import Optional

from app.domain.entities.triage import TriageUrgency


@dataclass(frozen=True)
class ClinicalChatSessionStatus:
    urgency: TriageUrgency
    is_emergency: bool
    emergency_instruction: Optional[str] = None
