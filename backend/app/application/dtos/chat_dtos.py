from dataclasses import dataclass, field
from typing import List, Optional
from app.domain.entities.medical_knowledge import ClinicalChatMessage
from app.domain.entities.clinical_chat_session_status import ClinicalChatSessionStatus
from app.domain.entities.triage import TriageUrgency
from app.domain.entities.medical_knowledge import ClinicalCitation

@dataclass(frozen=True)
class ScreeningAnsweredFactDTO:
    question_id: str
    answer_summary: str
    label: Optional[str] = None


@dataclass(frozen=True)
class ScreeningContextDTO:
    module_id: str
    module_title: str
    risk_level: str
    score: int = 0
    summary_highlight: str = ""
    recommended_scan_tab: Optional[str] = None
    known_duration_days: Optional[int] = None
    known_pain_scale: Optional[int] = None
    red_flags: List[str] = field(default_factory=list)
    triggered_rules: List[str] = field(default_factory=list)
    answered_facts: List[ScreeningAnsweredFactDTO] = field(default_factory=list)


@dataclass(frozen=True)
class ClinicalChatInput:
    user_id: str
    message: str
    consultation_id: Optional[str] = None
    duration_days: Optional[int] = None
    pain_scale: Optional[int] = None
    screening_context: Optional[ScreeningContextDTO] = None

@dataclass(frozen=True)
class ChatSuggestedAction:
    id: str
    label: str
    kind: str  # 'quick_reply' | 'navigate' | 'open_parameters' | 'emergency_call'
    tone: str = "secondary"  # 'primary' | 'secondary' | 'danger'
    reply_text: Optional[str] = None
    patch_pain_scale: Optional[int] = None
    patch_duration_days: Optional[int] = None
    href: Optional[str] = None


@dataclass(frozen=True)
class ChatFollowUpQuestion:
    id: str
    question: str
    options: List[str] = field(default_factory=list)
    allow_custom: bool = True
    custom_placeholder: Optional[str] = None


@dataclass(frozen=True)
class ClinicalChatOutput:
    consultation_id: Optional[str]
    reply: str
    urgency: TriageUrgency
    is_emergency: bool
    emergency_instruction: Optional[str]
    citations: List[ClinicalCitation]
    conversation_persisted: bool = False
    suggested_actions: List[ChatSuggestedAction] = field(default_factory=list)
    follow_up_questions: List[ChatFollowUpQuestion] = field(default_factory=list)


@dataclass(frozen=True)
class ClinicalChatHistoryOutput:
    consultation_id: str
    messages: List[ClinicalChatMessage]
    status: ClinicalChatSessionStatus
