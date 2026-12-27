from typing import Any, List, Literal, Optional
from pydantic import BaseModel, Field
from app.presentation.api.v1.schemas.chat_schemas import CitationSchema
from app.presentation.api.v1.schemas.wound_schemas import PatientScanSummarySchema, ScanExplanationSchema, ScanTraceStepSchema

class ABCDEAssessmentSchema(BaseModel):
    asymmetry_detected: bool
    border_irregular: bool
    color_variation_count: int
    detected_colors: List[str]
    estimated_diameter_mm: Optional[float] = None
    evolving_signs: Optional[bool] = None
    clinical_notes: str

class SkinScanResponse(BaseModel):
    record_id: str
    user_id: str
    predicted_class: str
    confidence: float
    risk_level: str
    abcde: ABCDEAssessmentSchema
    visual_description: str = Field(description="Temuan visual teramati; bukan diagnosis.")
    focus_overlay_base64: str = Field(
        description="Kotak perkiraan fokus model; bukan Grad-CAM atau penjelasan kausal."
    )
    visualization_type: Literal["approximate_focus_box"] = "approximate_focus_box"
    gradcam_base64: str = Field(
        description="Deprecated compatibility alias untuk focus_overlay_base64; bukan Grad-CAM.",
        deprecated=True,
    )
    kemenkes_triage_guideline: str
    medical_disclaimer: str
    citations: List[CitationSchema] = Field(default_factory=list)
    profile_risk_flags: List[str] = Field(default_factory=list)
    analysis_trace: List[ScanTraceStepSchema] = Field(default_factory=list)
    explanation: Optional[ScanExplanationSchema] = None
    patient_summary: Optional[PatientScanSummarySchema] = None

    @classmethod
    def from_result(cls, res: Any) -> "SkinScanResponse":
        return cls(
            record_id=res.record_id,
            user_id=res.user_id,
            predicted_class=res.predicted_class,
            confidence=res.confidence,
            risk_level=res.risk_level.value,
            abcde=ABCDEAssessmentSchema(**res.abcde.__dict__),
            visual_description=res.visual_description,
            focus_overlay_base64=res.focus_overlay_base64,
            visualization_type="approximate_focus_box",
            gradcam_base64=res.focus_overlay_base64,
            kemenkes_triage_guideline=res.kemenkes_triage_guideline,
            medical_disclaimer=res.medical_disclaimer,
            citations=CitationSchema.from_domain_list(res.citations),
            profile_risk_flags=list(res.profile_risk_flags),
            analysis_trace=[ScanTraceStepSchema(**step) for step in res.analysis_trace],
            explanation=ScanExplanationSchema(**res.explanation) if res.explanation else None,
            patient_summary=PatientScanSummarySchema(**res.patient_summary) if res.patient_summary else None,
        )


class SkinScanHistoryItemSchema(BaseModel):
    record_id: str
    predicted_class: str
    confidence: float
    risk_level: str
    image_url: Optional[str] = None
    focus_overlay_url: Optional[str] = None
    created_at: Optional[str] = None
