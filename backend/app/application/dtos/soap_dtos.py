from dataclasses import dataclass, field
from typing import Optional, Dict, Any, List

@dataclass(frozen=True)
class GenerateSoapInput:
    user_id: str
    consultation_id: Optional[str] = None
    patient_latitude: Optional[float] = None
    patient_longitude: Optional[float] = None
    require_clinical_data: bool = False
    manual_note: Optional[str] = None
    lab_record_ids: List[str] = field(default_factory=list)
    skin_record_ids: List[str] = field(default_factory=list)
    wound_record_ids: List[str] = field(default_factory=list)

@dataclass(frozen=True)
class SoapPreviewDTO:
    record_id: str
    record_number: str
    patient_name: str
    patient_nik_masked: str
    patient_age: Optional[int]
    patient_gender: Optional[str]
    created_at: str
    subjective: Dict[str, Any]
    objective: Dict[str, Any]
    assessment: Dict[str, Any]
    plan: Dict[str, Any]
    integrity_hash_sha256: str
    verification_url: str
    legal_disclaimer: str

@dataclass(frozen=True)
class ExportSoapDocumentInput:
    record_id: str
    user_id: str
    format: str = "html"

@dataclass(frozen=True)
class ExportSoapDocumentOutput:
    record_id: str
    content: str
    mime_type: str
    filename: str
