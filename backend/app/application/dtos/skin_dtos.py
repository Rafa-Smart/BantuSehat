from dataclasses import dataclass, field
from typing import List, Optional
from app.domain.entities.skin_record import LesionRiskLevel, ABCDEAssessment, SkinScanRecord
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk

@dataclass(frozen=True)
class SkinScanInput:
    """Input DTO untuk analisis skrining lesi kulit DermaScan."""
    user_id: str
    image_bytes: bytes
    consultation_id: Optional[str] = None
    patient_notes: Optional[str] = None  # Riwayat rasa gatal, perdarahan, atau riwayat keluarga

@dataclass(frozen=True)
class SkinScanOutput:
    """Output DTO hasil skrining klinis, evaluasi ABCDE, dan visualisasi Grad-CAM."""
    record_id: str
    user_id: str
    predicted_class: str
    confidence: float
    risk_level: LesionRiskLevel
    abcde: ABCDEAssessment
    gradcam_base64: str                  # Citra PNG base64 untuk ditampilkan langsung di UI
    kemenkes_triage_guideline: str
    medical_disclaimer: str
    citations: List[MedicalKnowledgeChunk] = field(default_factory=list)
