from dataclasses import dataclass, field
from typing import List, Optional
from app.domain.entities.skin_record import LesionRiskLevel, ABCDEAssessment
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk

@dataclass(frozen=True)
class SkinScanInput:
    """Input DTO untuk analisis skrining lesi kulit DermaScan."""
    user_id: str
    image_bytes: bytes
    consultation_id: Optional[str] = None
    patient_notes: Optional[str] = None  # Riwayat rasa gatal, perdarahan, atau riwayat keluarga
    evolving_signs: Optional[bool] = None  # Self-reported; null means not answered.
    include_profile: bool = False  # Pengguna memilih menyertakan data profil medis

@dataclass(frozen=True)
class SkinScanOutput:
    """Output skrining klinis, evaluasi ABCDE, dan kotak perkiraan fokus model."""
    record_id: str
    user_id: str
    predicted_class: str
    confidence: float
    risk_level: LesionRiskLevel
    abcde: ABCDEAssessment
    visual_description: str
    focus_overlay_base64: str            # PNG anotasi kotak fokus, bukan penjelasan model
    kemenkes_triage_guideline: str
    medical_disclaimer: str
    citations: List[MedicalKnowledgeChunk] = field(default_factory=list)
    profile_risk_flags: List[str] = field(default_factory=list)
    analysis_trace: List[dict] = field(default_factory=list)
    explanation: dict = field(default_factory=dict)
    patient_summary: dict = field(default_factory=dict, repr=False)
