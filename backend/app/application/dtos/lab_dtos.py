from dataclasses import dataclass, field
from typing import List, Optional
from app.domain.entities.lab_record import LabReportedPercentage, LabTestItem
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk

@dataclass(frozen=True)
class LabScanInput:
    """Input DTO untuk use case normalisasi hasil lab darah."""
    user_id: str
    gender: str
    patient_age_years: int
    raw_text: Optional[str] = None
    file_path: Optional[str] = None
    consultation_id: Optional[str] = None

@dataclass(frozen=True)
class LabScanOutput:
    """Output DTO hasil ekstraksi, normalisasi LOINC, dan interpretasi klinis."""
    user_id: str
    consultation_id: Optional[str]
    items: List[LabTestItem]
    total_tests: int
    abnormal_count: int
    panic_count: int
    has_panic_alert: bool
    clinical_summary: str
    record_ids: List[str]
    citations: List[MedicalKnowledgeChunk] = field(default_factory=list)
    reported_percentages: List[LabReportedPercentage] = field(default_factory=list)
    explanation: dict = field(default_factory=dict)
    patient_summary: dict = field(default_factory=dict, repr=False)
    unread_rows: List[str] = field(default_factory=list, repr=False)

