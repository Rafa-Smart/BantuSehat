from dataclasses import dataclass, field
from typing import List, Optional
from app.domain.entities.wound_record import WoundHealingPhase, FirstAidStep
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk

@dataclass(frozen=True)
class WoundScanInput:
    """Input DTO untuk use case analisis foto luka WoundScan."""
    user_id: str
    image_bytes: bytes
    consultation_id: Optional[str] = None
    patient_notes: Optional[str] = None  # Penyebab luka (kena air panas, pisau, paku berkarat, dll.)
    include_profile: bool = False  # Pengguna memilih menyertakan data profil medis

@dataclass(frozen=True)
class WoundScanOutput:
    """Output DTO hasil analisis luka, fase penyembuhan, infeksi, dan first aid Kemenkes."""
    record_id: str
    user_id: str
    wound_type: str
    healing_phase: Optional[WoundHealingPhase]
    estimated_healing_min_days: Optional[int]
    estimated_healing_max_days: Optional[int]
    infection_signs: bool
    tetanus_risk: bool
    emergency_level: str
    clinical_summary: str
    first_aid_steps: List[FirstAidStep]
    anti_myth_warnings: List[str]
    medical_disclaimer: str
    citations: List[MedicalKnowledgeChunk] = field(default_factory=list)
    profile_risk_flags: List[str] = field(default_factory=list)
    analysis_trace: List[dict] = field(default_factory=list)
    explanation: dict = field(default_factory=dict)
    patient_summary: dict = field(default_factory=dict, repr=False)
