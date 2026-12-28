from pydantic import BaseModel, Field, model_validator
from typing import Optional, Dict, Any, List, Literal

class SoapPreviewRequest(BaseModel):
    user_id: Optional[str] = Field(default=None, description="Opsional untuk kompatibilitas; harus sama dengan identitas token")
    consultation_id: Optional[str] = Field(default=None, description="ID Sesi Konsultasi Tertentu (Opsional)")
    patient_latitude: Optional[float] = Field(default=None, ge=-90, le=90, allow_inf_nan=False, description="Latitude GPS Pasien")
    patient_longitude: Optional[float] = Field(default=None, ge=-180, le=180, allow_inf_nan=False, description="Longitude GPS Pasien")
    manual_note: Optional[str] = Field(default=None, max_length=2000, description="Catatan keluhan mandiri pasien")
    lab_record_ids: List[str] = Field(default_factory=list, max_length=20)
    skin_record_ids: List[str] = Field(default_factory=list, max_length=10)
    wound_record_ids: List[str] = Field(default_factory=list, max_length=10)

    @model_validator(mode="after")
    def validate_coordinate_pair(self):
        if (self.patient_latitude is None) != (self.patient_longitude is None):
            raise ValueError("Latitude dan longitude harus dikirim bersama.")
        for record_id in self.lab_record_ids + self.skin_record_ids + self.wound_record_ids:
            if not record_id or len(record_id) > 64 or not all(c.isalnum() or c in "-_" for c in record_id):
                raise ValueError("ID rekam scan tidak valid.")
        return self

def _validate_record_ids(ids: List[str]) -> None:
    for record_id in ids:
        if not record_id or len(record_id) > 64 or not all(c.isalnum() or c in "-_" for c in record_id):
            raise ValueError("ID rekam tidak valid.")


class SoapSourcesRequest(BaseModel):
    consultation_id: Optional[str] = Field(default=None, max_length=64)
    screening_record_id: Optional[str] = Field(default=None, max_length=64)
    measurement_record_ids: List[str] = Field(default_factory=list, max_length=20)
    lab_record_ids: List[str] = Field(default_factory=list, max_length=20)
    skin_record_ids: List[str] = Field(default_factory=list, max_length=10)
    wound_record_ids: List[str] = Field(default_factory=list, max_length=10)
    manual_note: Optional[str] = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def validate_source_ids(self):
        single_ids = [x for x in (self.consultation_id, self.screening_record_id) if x]
        _validate_record_ids(
            single_ids
            + self.measurement_record_ids
            + self.lab_record_ids
            + self.skin_record_ids
            + self.wound_record_ids
        )
        return self


class SoapSaveRequest(BaseModel):
    mode: Literal["new", "append"]
    target_record_id: Optional[str] = Field(default=None, max_length=64)
    sources: SoapSourcesRequest
    group_id: Optional[str] = Field(default=None, max_length=64)
    new_group_name: Optional[str] = Field(default=None, max_length=80)

    @model_validator(mode="after")
    def validate_target(self):
        if self.mode == "append" and not self.target_record_id:
            raise ValueError("target_record_id wajib diisi saat mode='append'.")
        if self.target_record_id:
            _validate_record_ids([self.target_record_id])
        return self


class EvidenceItemResponse(BaseModel):
    source_type: str
    source_id: str
    captured_at: str
    title: str
    facts: Dict[str, Any]
    quality: Literal["complete", "partial"]
    missing: List[str] = Field(default_factory=list)


class SoapEvidencePreviewResponse(BaseModel):
    profile: Dict[str, Any]
    items: List[EvidenceItemResponse]
    completeness: List[str] = Field(default_factory=list)


class SoapEntryResponse(BaseModel):
    entry_id: str
    created_at: str
    sources: List[Dict[str, Any]] = Field(default_factory=list)
    subjective_narrative: str
    objective_narrative: str
    assessment_narrative: str
    plan_narrative: str
    evidence_refs: List[str] = Field(default_factory=list)
    ai_status: str = "ai"
    completeness_warnings: List[str] = Field(default_factory=list)
    plain_summary: str = ""
    basis: List[Dict[str, Any]] = Field(default_factory=list)


class SoapShareOptionsRequest(BaseModel):
    include_address: bool = False
    include_phone: bool = False
    include_emergency_contact: bool = False
    include_nik: bool = False
    # Foto scan: -1 tanpa batas, 0 tanpa foto, N = hilang setelah N jam sejak QR dibuat.
    photo_hours: Optional[int] = Field(default=None, ge=-1, le=720)


class LatestMedicalProfileResponse(BaseModel):
    full_name: Optional[str] = None
    age_years: Optional[int] = None
    gender: Optional[str] = None
    allergies: List[str] = Field(default_factory=list)
    chronic_conditions: List[str] = Field(default_factory=list)
    regular_medications: List[str] = Field(default_factory=list)
    address: Optional[str] = None
    phone: Optional[str] = None
    emergency_contact: Optional[str] = None
    nik: Optional[str] = None
    avatar_url: Optional[str] = None
    updated_at: Optional[str] = None


class SoapPreviewResponse(BaseModel):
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
    latest_medical_profile: Optional[LatestMedicalProfileResponse] = None
    share_options: Optional[Dict[str, Any]] = None
    entries: List[SoapEntryResponse] = Field(default_factory=list)
    unified_summary: str = ""
    version: int = 1
    regular_medications: List[str] = Field(default_factory=list)
    ai_status: str = "template"
    edited_sections: List[str] = Field(default_factory=list)


class SoapHistoryItemResponse(BaseModel):
    record_id: str
    record_number: str
    created_at: str
    consultation_id: Optional[str] = None
    chief_complaint: str
    clinical_summary: str
    version: int = 1
    entries_count: int = 0


class SoapHistoryResponse(BaseModel):
    records: List[SoapHistoryItemResponse]

class SoapExportRequest(BaseModel):
    record_id: str = Field(..., description="ID Dokumen Rekam Medis dari hasil preview")
    format: Literal["html"] = Field(default="html", description="Format dokumen yang tersedia")

class SoapExportResponse(BaseModel):
    record_id: str
    content: str
    mime_type: str
    filename: str
