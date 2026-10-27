from typing import List, Optional
from pydantic import BaseModel, Field

class TriageRequest(BaseModel):
    user_id: str = Field(default="guest-patient-01", description="ID pengguna/pasien terautentikasi")
    chief_complaint: str = Field(..., min_length=3, description="Keluhan utama yang dirasakan pasien")
    duration_days: int = Field(default=1, ge=0, le=365, description="Berapa hari gejala telah dirasakan")
    pain_scale: int = Field(default=1, ge=1, le=10, description="Skala nyeri dari 1 (ringan) hingga 10 (hebat)")
    additional_symptoms: Optional[str] = Field(default=None, description="Gejala penyerta lain")

class TriageResponse(BaseModel):
    chief_complaint: str
    urgency: str
    is_emergency: bool
    emergency_instruction: Optional[str]
    cited_guidelines: List[str]
    recommended_action: str
    session_id: Optional[str]
