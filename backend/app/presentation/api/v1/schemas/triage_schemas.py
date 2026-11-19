from typing import List, Optional
from pydantic import BaseModel, Field

class TriageRequest(BaseModel):
    user_id: Optional[str] = Field(default=None, description="Opsional untuk kompatibilitas; harus sama dengan identitas token")
    chief_complaint: str = Field(..., min_length=3, description="Keluhan utama yang dirasakan pasien")
    duration_days: Optional[int] = Field(default=None, ge=0, le=365, description="Berapa hari gejala telah dirasakan, jika diketahui")
    pain_scale: Optional[int] = Field(default=None, ge=0, le=10, description="Skala nyeri 0-10, jika dilaporkan")
    additional_symptoms: Optional[str] = Field(default=None, description="Gejala penyerta lain")
    consultation_id: Optional[str] = Field(default=None, description="ID konsultasi yang sedang dilanjutkan")

class TriageResponse(BaseModel):
    chief_complaint: str
    urgency: str
    is_emergency: bool
    emergency_instruction: Optional[str]
    cited_guidelines: List[str]
    recommended_action: str
    session_id: Optional[str]
