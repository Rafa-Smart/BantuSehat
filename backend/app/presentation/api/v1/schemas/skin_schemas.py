from typing import List, Optional
from pydantic import BaseModel, Field
from app.presentation.api.v1.schemas.chat_schemas import CitationSchema

class ABCDEAssessmentSchema(BaseModel):
    asymmetry_detected: bool
    asymmetry_score: float
    border_irregular: bool
    border_irregularity_index: float
    color_variation_count: int
    detected_colors: List[str]
    estimated_diameter_mm: float
    evolving_signs: bool
    clinical_notes: str

class SkinScanResponse(BaseModel):
    record_id: str
    user_id: str
    predicted_class: str
    confidence: float
    risk_level: str
    abcde: ABCDEAssessmentSchema
    gradcam_base64: str
    kemenkes_triage_guideline: str
    medical_disclaimer: str
    citations: List[CitationSchema] = Field(default_factory=list)
