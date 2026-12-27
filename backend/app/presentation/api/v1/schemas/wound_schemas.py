from typing import Any, List, Literal, Optional
from pydantic import BaseModel, Field
from app.presentation.api.v1.schemas.chat_schemas import CitationSchema

class FirstAidStepSchema(BaseModel):
    step_number: int
    title: str
    instruction: str
    warning: Optional[str] = None
    is_do_not: bool = False

class ScanTraceStepSchema(BaseModel):
    index: int
    name: str
    status: str
    detail: str


class ScanExplanationItemSchema(BaseModel):
    text: str
    source: str  # ai | aturan | pasien | profil


class ScanExplanationSectionSchema(BaseModel):
    id: str
    title: str
    items: List[ScanExplanationItemSchema]


class ScanExplanationSchema(BaseModel):
    notice: str
    sections: List[ScanExplanationSectionSchema]


class PatientScanPointSchema(BaseModel):
    title: str = ""
    text: str


class PatientScanSummarySchema(BaseModel):
    """Ringkasan hasil scan dalam bahasa awam (jawaban AI, atau aturan sistem bila AI tak tersedia)."""
    headline: str
    level: Literal["tenang", "perhatian", "segera"]
    summary: str
    points: List[PatientScanPointSchema] = Field(default_factory=list)
    actions: List[str] = Field(default_factory=list)
    warning_signs: List[str] = Field(default_factory=list)
    source: Literal["ai", "sistem"] = "sistem"


class WoundScanResponse(BaseModel):
    record_id: str
    user_id: str
    wound_type: str
    healing_phase: Optional[str] = None
    estimated_healing_min_days: Optional[int] = None
    estimated_healing_max_days: Optional[int] = None
    infection_signs: bool
    tetanus_risk: bool
    emergency_level: str
    clinical_summary: str
    first_aid_steps: List[FirstAidStepSchema]
    anti_myth_warnings: List[str]
    medical_disclaimer: str
    citations: List[CitationSchema] = Field(default_factory=list)
    profile_risk_flags: List[str] = Field(default_factory=list)
    analysis_trace: List[ScanTraceStepSchema] = Field(default_factory=list)
    explanation: Optional[ScanExplanationSchema] = None
    patient_summary: Optional[PatientScanSummarySchema] = None

    @classmethod
    def from_result(cls, res: Any) -> "WoundScanResponse":
        return cls(
            record_id=res.record_id,
            user_id=res.user_id,
            wound_type=res.wound_type,
            healing_phase=res.healing_phase.value if res.healing_phase else None,
            estimated_healing_min_days=res.estimated_healing_min_days,
            estimated_healing_max_days=res.estimated_healing_max_days,
            infection_signs=res.infection_signs,
            tetanus_risk=res.tetanus_risk,
            emergency_level=res.emergency_level,
            clinical_summary=res.clinical_summary,
            first_aid_steps=[FirstAidStepSchema(**s.__dict__) for s in res.first_aid_steps],
            anti_myth_warnings=res.anti_myth_warnings,
            medical_disclaimer=res.medical_disclaimer,
            citations=CitationSchema.from_domain_list(res.citations),
            profile_risk_flags=list(res.profile_risk_flags),
            analysis_trace=[ScanTraceStepSchema(**step) for step in res.analysis_trace],
            explanation=ScanExplanationSchema(**res.explanation) if res.explanation else None,
            patient_summary=PatientScanSummarySchema(**res.patient_summary) if res.patient_summary else None,
        )


class WoundScanHistoryItemSchema(BaseModel):
    record_id: str
    wound_type: str
    infection_signs: bool
    tetanus_risk: Optional[bool] = None
    emergency_level: Optional[str] = None
    clinical_summary: Optional[str] = None
    image_url: Optional[str] = None
    created_at: Optional[str] = None
