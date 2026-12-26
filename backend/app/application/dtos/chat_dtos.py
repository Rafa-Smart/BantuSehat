from app.domain.entities.reminder_draft import ReminderDraft
from dataclasses import dataclass, field
from typing import Any, List, Optional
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
class JourneyScanContextDTO:
    tab: str
    label: str
    status: Optional[str] = None
    urgency: Optional[str] = None


@dataclass(frozen=True)
class ScreeningContextDTO:
    module_id: str
    module_title: str
    risk_level: str = "indicative"
    score: int = 0
    summary_highlight: str = ""
    recommended_scan_tab: Optional[str] = None
    known_duration_days: Optional[int] = None
    known_pain_scale: Optional[int] = None
    red_flags: List[str] = field(default_factory=list)
    triggered_rules: List[str] = field(default_factory=list)
    answered_facts: List[ScreeningAnsweredFactDTO] = field(default_factory=list)
    context_type: str = "screening"
    scans: List[JourneyScanContextDTO] = field(default_factory=list)


@dataclass(frozen=True)
class ChatClarificationAnswer:
    question_id: str
    answer: str
    question: Optional[str] = None


@dataclass(frozen=True)
class ChatThinkingStep:
    id: str
    label: str
    status: str  # 'pending' | 'active' | 'done'
    detail: Optional[str] = None


@dataclass(frozen=True)
class ClinicalChatInput:
    user_id: str
    message: str
    consultation_id: Optional[str] = None
    duration_days: Optional[int] = None
    pain_scale: Optional[int] = None
    screening_context: Optional[ScreeningContextDTO] = None
    soap_record_id: Optional[str] = None
    soap_group_ids: Optional[list[str]] = None
    soap_record_ids: Optional[list[str]] = None
    # Hasil yang dibuka lewat tombol konsultasi (ResultChatSources); isinya dimuat server.
    result_sources: Optional[Any] = None
    mode: str = "standard"  # 'standard' | 'deepen'
    deepen_round: int = 0
    clarification_answers: List[ChatClarificationAnswer] = field(default_factory=list)
    include_profile: bool = False
    # Data pribadi yang diminta pesan ini (profil, pengingat, SOAP, hasil); dimuat server, bukan klien.
    personal_data: Optional[str] = None

@dataclass(frozen=True)
class ChatSuggestedAction:
    id: str
    label: str
    kind: str  # 'quick_reply' | 'deepen' | 'navigate' | 'open_parameters' | 'emergency_call'
    tone: str = "secondary"  # 'primary' | 'secondary' | 'danger'
    reply_text: Optional[str] = None
    patch_pain_scale: Optional[int] = None
    patch_duration_days: Optional[int] = None
    href: Optional[str] = None
    deepen_round: Optional[int] = None


@dataclass(frozen=True)
class ChatFollowUpQuestion:
    id: str
    question: str
    options: List[str] = field(default_factory=list)
    allow_custom: bool = True
    custom_placeholder: Optional[str] = None
    input_type: str = "single"  # 'single' | 'multi' | 'scale' | 'duration' | 'text'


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
    reminder_drafts: List[ReminderDraft] = field(default_factory=list)
    thinking_steps: List[ChatThinkingStep] = field(default_factory=list)
    deepen_round: int = 0
    crisis_detected: bool = False


@dataclass(frozen=True)
class ClinicalChatHistoryOutput:
    consultation_id: str
    messages: List[ClinicalChatMessage]
    status: ClinicalChatSessionStatus
