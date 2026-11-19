from typing import List, Optional
from pydantic import BaseModel, Field
from app.presentation.api.v1.schemas.chat_schemas import CitationSchema

class FirstAidStepSchema(BaseModel):
    step_number: int
    title: str
    instruction: str
    warning: Optional[str] = None
    is_do_not: bool = False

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
