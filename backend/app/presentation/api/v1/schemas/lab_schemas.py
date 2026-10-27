from typing import List, Optional, Tuple
from pydantic import BaseModel, Field

class LabScanTextRequest(BaseModel):
    user_id: str = Field(..., description="UUID pengguna sesuai Supabase Auth")
    raw_text: str = Field(..., description="Teks hasil scan atau OCR dari lembar hasil lab")
    gender: str = Field("male", description="Jenis kelamin pasien ('male' atau 'female')")
    consultation_id: Optional[str] = Field(None, description="UUID konsultasi jika terhubung dengan sesi anamnesis")

class LabTestItemSchema(BaseModel):
    test_name: str = Field(..., description="Nama baku pemeriksaan lab darah")
    loinc_code: str = Field(..., description="Kode standar LOINC Kemenkes RI")
    extracted_value: float = Field(..., description="Nilai numerik hasil pemeriksaan")
    unit: str = Field(..., description="Satuan ukuran hasil tes (g/dL, /uL, mg/dL, dll)")
    ref_min: float = Field(..., description="Batas bawah rentang rujukan normal")
    ref_max: float = Field(..., description="Batas atas rentang rujukan normal")
    status: str = Field(..., description="Status klinis ('low', 'normal', 'high', 'panic')")
    is_panic: bool = Field(..., description="Penanda kondisi kritis gawat darurat (Panic Value)")
    original_line: Optional[str] = Field(None, description="Baris teks asli hasil ekstraksi")

from app.presentation.api.v1.schemas.chat_schemas import CitationSchema

class LabScanResponse(BaseModel):
    user_id: str
    consultation_id: Optional[str] = None
    items: List[LabTestItemSchema]
    total_tests: int
    abnormal_count: int
    panic_count: int
    has_panic_alert: bool
    clinical_summary: str
    record_ids: List[str] = Field(default_factory=list)
    citations: List[CitationSchema] = Field(default_factory=list)


class LoincDictionaryItemSchema(BaseModel):
    canonical_name: str
    loinc_code: str
    aliases: List[str]
    unit: str
    male_range: Tuple[float, float]
    female_range: Tuple[float, float]
    panic_min: float
    panic_max: float
    description: str

class LoincDictionaryResponse(BaseModel):
    total_standard_tests: int
    tests: List[LoincDictionaryItemSchema]
