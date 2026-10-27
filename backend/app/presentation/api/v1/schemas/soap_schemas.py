from pydantic import BaseModel, Field
from typing import Optional, Dict, Any, List

class SoapPreviewRequest(BaseModel):
    user_id: str = Field(..., description="ID Pengguna / Pasien")
    consultation_id: Optional[str] = Field(default=None, description="ID Sesi Konsultasi Tertentu (Opsional)")
    patient_latitude: Optional[float] = Field(default=None, description="Latitude GPS Pasien")
    patient_longitude: Optional[float] = Field(default=None, description="Longitude GPS Pasien")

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

class SoapExportRequest(BaseModel):
    record_id: str = Field(..., description="ID Dokumen Rekam Medis dari hasil preview")
    format: str = Field(default="html", description="Format dokumen: html atau pdf")

class SoapExportResponse(BaseModel):
    record_id: str
    content: str
    mime_type: str
    filename: str
