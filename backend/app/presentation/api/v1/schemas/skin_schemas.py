from typing import List, Literal, Optional
from pydantic import BaseModel, Field
from app.presentation.api.v1.schemas.chat_schemas import CitationSchema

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
