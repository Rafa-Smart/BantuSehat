from typing import Any, Iterable, List, Optional
from pydantic import BaseModel, Field, field_validator

from app.domain.entities.clinical_sources import (
    OfficialClinicalSource,
    is_allowed_citation_url,
)


class CitationSchema(BaseModel):
    source_title: str = Field(..., description="Judul dokumen resmi Kemenkes RI")
    source_chapter: str = Field(..., description="Bab dan judul sub-panduan klinis")
    page_number: int = Field(..., description="Nomor halaman fisik dokumen PDF")
    source_url: str = Field(..., description="Tautan unduh/verifikasi dokumen")

    @classmethod
    def from_domain(cls, citation: Any) -> "CitationSchema":
        return cls(
            source_title=citation.source_title,
            source_chapter=citation.source_chapter or "",
            page_number=citation.page_number,
            source_url=citation.source_url or "",
        )

    @classmethod
    def from_domain_list(cls, citations: Iterable[Any]) -> List["CitationSchema"]:
        return [cls.from_domain(c) for c in citations]

class ScreeningAnsweredFactSchema(BaseModel):
    question_id: str = Field(..., min_length=1, max_length=120)
    label: Optional[str] = Field(default=None, max_length=240)
    answer_summary: str = Field(..., min_length=1, max_length=500)


class JourneyScanContextSchema(BaseModel):
    tab: str = Field(..., min_length=1, max_length=64)
    label: str = Field(..., min_length=1, max_length=600)
    status: Optional[str] = Field(default=None, max_length=32)
    urgency: Optional[str] = Field(default=None, max_length=32)


class ScreeningContextSchema(BaseModel):
    module_id: str = Field(..., min_length=1, max_length=80)
    module_title: str = Field(..., min_length=1, max_length=160)
    risk_level: str = Field(default="indicative", min_length=1, max_length=32)
    score: int = Field(default=0, ge=0, le=1000)
    summary_highlight: str = Field(default="", max_length=600)
    recommended_scan_tab: Optional[str] = Field(default=None, max_length=32)
    known_duration_days: Optional[int] = Field(default=None, ge=0, le=365)
    known_pain_scale: Optional[int] = Field(default=None, ge=0, le=10)
    red_flags: List[str] = Field(default_factory=list, max_length=20)
    triggered_rules: List[str] = Field(default_factory=list, max_length=20)
    answered_facts: List[ScreeningAnsweredFactSchema] = Field(default_factory=list, max_length=30)
    context_type: str = Field(default="screening", pattern="^(screening|early_detection|scanner|mixed)$")
    scans: List[JourneyScanContextSchema] = Field(default_factory=list, max_length=15)

    def to_dto(self) -> Any:
        from app.application.dtos.chat_dtos import (
            JourneyScanContextDTO,
            ScreeningAnsweredFactDTO,
            ScreeningContextDTO,
        )

        return ScreeningContextDTO(
            module_id=self.module_id.strip(),
            module_title=self.module_title.strip(),
            risk_level=self.risk_level.strip(),
            score=self.score,
            summary_highlight=self.summary_highlight.strip(),
            recommended_scan_tab=self.recommended_scan_tab.strip() if self.recommended_scan_tab else None,
            known_duration_days=self.known_duration_days,
            known_pain_scale=self.known_pain_scale,
            red_flags=[item.strip() for item in self.red_flags if item.strip()],
            triggered_rules=[item.strip() for item in self.triggered_rules if item.strip()],
            answered_facts=[
                ScreeningAnsweredFactDTO(
                    question_id=fact.question_id.strip(),
                    label=fact.label.strip() if fact.label else None,
                    answer_summary=fact.answer_summary.strip(),
                )
                for fact in self.answered_facts
            ],
            context_type=self.context_type,
            scans=[
                JourneyScanContextDTO(
                    tab=scan.tab.strip(),
                    label=scan.label.strip(),
                    status=scan.status.strip() if scan.status else None,
                    urgency=scan.urgency.strip() if scan.urgency else None,
                )
                for scan in self.scans
            ],
        )


class ClarificationAnswerSchema(BaseModel):
    question_id: str = Field(..., min_length=1, max_length=120)
    question: Optional[str] = Field(default=None, max_length=240)
    answer: str = Field(..., min_length=1, max_length=500)


class ThinkingStepSchema(BaseModel):
    id: str
    label: str
    status: str = "done"
    detail: Optional[str] = None


class ResultSourcesSchema(BaseModel):
    """ID hasil yang dibuka lewat tombol konsultasi; isi lengkapnya dimuat server dari rekam milik pasien."""

    screening_record_id: Optional[str] = Field(default=None, min_length=1, max_length=64)
    measurement_record_ids: List[str] = Field(default_factory=list, max_length=10)
    lab_record_ids: List[str] = Field(default_factory=list, max_length=10)
    skin_record_ids: List[str] = Field(default_factory=list, max_length=10)
    wound_record_ids: List[str] = Field(default_factory=list, max_length=10)

    @field_validator("measurement_record_ids", "lab_record_ids", "skin_record_ids", "wound_record_ids")
    @classmethod
    def _ids_bounded(cls, value: List[str]) -> List[str]:
        cleaned = list(dict.fromkeys(v.strip() for v in value if v and v.strip()))
        if any(len(v) > 64 for v in cleaned):
            raise ValueError("ID hasil terlalu panjang.")
        return cleaned

    def to_dto(self) -> Any:
        from app.application.use_cases.result_chat_context import ResultChatSources

        return ResultChatSources(
            screening_record_id=self.screening_record_id.strip() if self.screening_record_id else None,
            measurement_record_ids=self.measurement_record_ids,
            lab_record_ids=self.lab_record_ids,
            skin_record_ids=self.skin_record_ids,
            wound_record_ids=self.wound_record_ids,
        )


class ChatRequest(BaseModel):
    user_id: Optional[str] = Field(default=None, description="Opsional untuk kompatibilitas; harus sama dengan identitas token")
    message: str = Field(..., min_length=1, max_length=4000, description="Pesan / keluhan pasien saat anamnesis")
    consultation_id: Optional[str] = Field(None, description="ID sesi konsultasi jika multi-turn")
    duration_days: Optional[int] = Field(None, ge=0, le=365, description="Durasi keluhan berlangsung (hari), jika diketahui")
    pain_scale: Optional[int] = Field(None, ge=0, le=10, description="Skala nyeri 0-10, jika dilaporkan")
    screening_context: Optional[ScreeningContextSchema] = Field(
        default=None,
        description="Konteks hasil skrining mandiri aktif (non-PII) agar AI tidak mengulang pertanyaan",
    )
    soap_record_id: Optional[str] = Field(
        default=None,
        max_length=64,
        description="ID rekam SOAP milik pasien; backend memuat isi lengkapnya sebagai konteks chat",
    )
    soap_group_ids: Optional[list[str]] = Field(
        default=None,
        max_length=10,
        description="ID grup SOAP yang dipilih pasien; rekam di dalamnya dimuat berurutan dari yang terlama",
    )
    soap_record_ids: Optional[list[str]] = Field(
        default=None,
        max_length=20,
        description="ID rekam SOAP tunggal (tanpa grup) yang dipilih pasien sebagai konteks chat",
    )
    result_sources: Optional[ResultSourcesSchema] = Field(
        default=None,
        description="Hasil wawancara/deteksi dini/pemindaian yang dibuka lewat tombol konsultasi",
    )
    mode: str = Field(default="standard", pattern="^(standard|deepen)$")
    deepen_round: int = Field(default=0, ge=0, le=10)
    clarification_answers: List[ClarificationAnswerSchema] = Field(default_factory=list, max_length=20)
    include_profile: bool = Field(default=False, description="Sertakan profil medis (tanpa identitas) bila pengguna memilihnya")

    @field_validator("message")
    @classmethod
    def message_must_contain_text(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Pesan keluhan tidak boleh kosong.")
        return value

class ReminderDraftSchema(BaseModel):
    """Usulan pengingat obat; belum tersimpan. Pengguna memverifikasi sebelum menyimpan."""

    name: str
    matched_name: Optional[str] = None
    bpom_ref: Optional[str] = None
    times: List[str] = Field(default_factory=list)
    missing: List[str] = Field(default_factory=list)
    verified: bool = False
    start_offset_days: Optional[int] = None
    duration_days: Optional[int] = None

    @classmethod
    def from_domain_list(cls, drafts: Iterable[Any]) -> List["ReminderDraftSchema"]:
        return [
            cls(
                name=d.name,
                matched_name=d.matched_name,
                bpom_ref=d.bpom_ref,
                times=list(d.times),
                missing=list(d.missing),
                verified=d.verified,
                start_offset_days=getattr(d, "start_offset_days", None),
                duration_days=getattr(d, "duration_days", None),
            )
            for d in drafts
        ]


class SuggestedActionSchema(BaseModel):
    id: str
    label: str
    kind: str
    tone: str = "secondary"
    reply_text: Optional[str] = None
    patch_pain_scale: Optional[int] = None
    patch_duration_days: Optional[int] = None
    href: Optional[str] = None
    deepen_round: Optional[int] = None


class FollowUpQuestionSchema(BaseModel):
    id: str
    question: str
    options: List[str] = Field(default_factory=list)
    allow_custom: bool = True
    custom_placeholder: Optional[str] = None
    input_type: str = "single"


class ChatResponse(BaseModel):
    consultation_id: Optional[str] = None
    reply: str
    urgency: str
    is_emergency: bool
    emergency_instruction: Optional[str] = None
    citations: List[CitationSchema] = Field(default_factory=list)
    conversation_persisted: bool = False
    suggested_actions: List[SuggestedActionSchema] = Field(default_factory=list)
    follow_up_questions: List[FollowUpQuestionSchema] = Field(default_factory=list)
    reminder_drafts: List[ReminderDraftSchema] = Field(default_factory=list)
    thinking_steps: List[ThinkingStepSchema] = Field(default_factory=list)
    deepen_round: int = 0
    crisis_detected: bool = False

    @classmethod
    def from_output(cls, output: Any) -> "ChatResponse":
        return cls(
            consultation_id=output.consultation_id,
            reply=output.reply,
            urgency=output.urgency.value,
            is_emergency=output.is_emergency,
            emergency_instruction=output.emergency_instruction,
            citations=CitationSchema.from_domain_list(output.citations),
            conversation_persisted=output.conversation_persisted,
            suggested_actions=[
                SuggestedActionSchema(
                    id=a.id,
                    label=a.label,
                    kind=a.kind,
                    tone=a.tone,
                    reply_text=a.reply_text,
                    patch_pain_scale=a.patch_pain_scale,
                    patch_duration_days=a.patch_duration_days,
                    href=a.href,
                    deepen_round=getattr(a, "deepen_round", None),
                )
                for a in output.suggested_actions
            ],
            follow_up_questions=[
                FollowUpQuestionSchema(
                    id=q.id,
                    question=q.question,
                    options=list(q.options),
                    allow_custom=q.allow_custom,
                    custom_placeholder=q.custom_placeholder,
                    input_type=getattr(q, "input_type", "single"),
                )
                for q in output.follow_up_questions
            ],
            reminder_drafts=ReminderDraftSchema.from_domain_list(output.reminder_drafts),
            thinking_steps=[
                ThinkingStepSchema(
                    id=s.id,
                    label=s.label,
                    status=s.status,
                    detail=s.detail,
                )
                for s in getattr(output, "thinking_steps", [])
            ],
            deepen_round=getattr(output, "deepen_round", 0),
            crisis_detected=getattr(output, "crisis_detected", False),
        )


class ChatHistoryMessageSchema(BaseModel):
    id: str
    sender: str
    message_text: str
    created_at: Optional[str] = None
    citations: List[CitationSchema] = Field(default_factory=list)
    suggested_actions: List[SuggestedActionSchema] = Field(default_factory=list)
    follow_up_questions: List[FollowUpQuestionSchema] = Field(default_factory=list)
    reminder_drafts: List[ReminderDraftSchema] = Field(default_factory=list)
    deepen_round: int = 0


class ChatHistoryResponse(BaseModel):
    consultation_id: Optional[str] = None
    urgency: str = "unknown"
    is_emergency: bool = False
    emergency_instruction: Optional[str] = None
    messages: List[ChatHistoryMessageSchema] = Field(default_factory=list)

    @classmethod
    def from_history(cls, history: Any) -> "ChatHistoryResponse":
        if history is None:
            return cls()
        messages = []
        for message in history.messages:
            citations = []
            for raw in message.citation_metadata:
                try:
                    citation = CitationSchema(**raw)
                    if is_allowed_citation_url(citation.source_url):
                        citations.append(citation)
                except (TypeError, ValueError):
                    continue
            metadata = message.interaction_metadata if isinstance(message.interaction_metadata, dict) else {}
            def valid_items(key: str, schema: type[BaseModel]) -> list[BaseModel]:
                raw_items = metadata.get(key)
                if not isinstance(raw_items, list):
                    return []
                parsed = []
                for item in raw_items[:20]:
                    if not isinstance(item, dict):
                        continue
                    try:
                        parsed.append(schema.model_validate(item))
                    except ValueError:
                        continue
                return parsed
            deepen_round = metadata.get("deepen_round")
            messages.append(
                ChatHistoryMessageSchema(
                    id=message.id or "",
                    sender=message.sender,
                    message_text=message.message_text,
                    created_at=message.created_at,
                    citations=citations,
                    suggested_actions=valid_items("suggested_actions", SuggestedActionSchema),
                    follow_up_questions=valid_items("follow_up_questions", FollowUpQuestionSchema),
                    reminder_drafts=valid_items("reminder_drafts", ReminderDraftSchema),
                    deepen_round=deepen_round if isinstance(deepen_round, int) and 0 <= deepen_round <= 10 else 0,
                )
            )
        return cls(
            consultation_id=history.consultation_id,
            urgency=history.status.urgency.value,
            is_emergency=history.status.is_emergency,
            emergency_instruction=history.status.emergency_instruction,
            messages=messages,
        )


class ChatConversationSummarySchema(BaseModel):
    consultation_id: str
    created_at: str
    title: str
    urgency: str
    is_emergency: bool


class ChatConversationListResponse(BaseModel):
    conversations: List[ChatConversationSummarySchema]


class OfficialSourceSchema(BaseModel):
    title: str
    description: str
    authority: str
    url: str


class OfficialSourcesResponse(BaseModel):
    official_guidelines: List[OfficialSourceSchema]

    @classmethod
    def from_sources(cls, sources: Iterable[OfficialClinicalSource]) -> "OfficialSourcesResponse":
        return cls(
            official_guidelines=[
                OfficialSourceSchema(
                    title=src.title,
                    description=src.description,
                    authority=src.authority,
                    url=src.url,
                )
                for src in sources
            ]
        )
