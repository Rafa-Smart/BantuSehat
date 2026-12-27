from typing import Any, List, Literal, Optional, Sequence, Tuple
from pydantic import BaseModel, Field

from app.presentation.api.v1.schemas.chat_schemas import CitationSchema
from app.presentation.api.v1.schemas.wound_schemas import PatientScanSummarySchema, ScanExplanationSchema

class LabScanTextRequest(BaseModel):
    user_id: Optional[str] = Field(default=None, description="Opsional untuk kompatibilitas; harus sama dengan identitas token")
    raw_text: str = Field(
        ..., min_length=1, max_length=200_000,
        description="Teks hasil scan atau OCR dari lembar hasil lab (maksimal 200.000 karakter)",
    )
    gender: Literal["male", "female"] = Field(..., description="Jenis acuan laboratorium yang digunakan")
    patient_age_years: int = Field(
        ..., ge=0, le=120,
        description="Umur pasien; ambang kritis dewasa hanya dipakai bila umur >= 18 tahun",
    )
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
    description: Optional[str] = None
    reference_source: Optional[Literal["report", "standard"]] = None


class LabReportedPercentageSchema(BaseModel):
    test_name: str
    value: float = Field(ge=0, le=100)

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
    reported_percentages: List[LabReportedPercentageSchema] = Field(default_factory=list)
    explanation: Optional[ScanExplanationSchema] = None
    patient_summary: Optional[PatientScanSummarySchema] = None
    unread_rows: List[str] = Field(default_factory=list, repr=False)

    @classmethod
    def from_result(cls, res: Any) -> "LabScanResponse":
        return cls(
            user_id=res.user_id,
            consultation_id=res.consultation_id,
            items=[
                LabTestItemSchema(
                    test_name=it.test_name,
                    loinc_code=it.loinc_code,
                    extracted_value=it.extracted_value,
                    unit=it.unit,
                    ref_min=it.ref_min,
                    ref_max=it.ref_max,
                    status=it.status.value,
                    is_panic=it.is_panic,
                    original_line=it.original_line,
                    description=it.description,
                    reference_source=it.reference_source,
                )
                for it in res.items
            ],
            total_tests=res.total_tests,
            abnormal_count=res.abnormal_count,
            panic_count=res.panic_count,
            has_panic_alert=res.has_panic_alert,
            clinical_summary=res.clinical_summary,
            record_ids=res.record_ids,
            citations=CitationSchema.from_domain_list(res.citations),
            reported_percentages=[
                LabReportedPercentageSchema(test_name=item.test_name, value=item.value)
                for item in res.reported_percentages
            ],
            explanation=ScanExplanationSchema(**res.explanation) if res.explanation else None,
            patient_summary=PatientScanSummarySchema(**res.patient_summary) if res.patient_summary else None,
            unread_rows=list(getattr(res, "unread_rows", None) or []),
        )


class LoincDictionaryItemSchema(BaseModel):
    canonical_name: str
    loinc_code: str
    aliases: List[str]
    unit: str
    male_range: Tuple[float, float]
    female_range: Tuple[float, float]
    panic_min: Optional[float] = Field(
        description="Ambang kritis dewasa dari daftar UPK Kemenkes; null bila tidak tersedia sumber yang ditelaah"
    )
    panic_max: Optional[float] = Field(
        description="Ambang kritis dewasa dari daftar UPK Kemenkes; null bila tidak tersedia sumber yang ditelaah"
    )
    panic_min_inclusive: bool = Field(default=True, description="Apakah batas bawah ikut ditandai kritis")
    panic_max_inclusive: bool = Field(default=True, description="Apakah batas atas ikut ditandai kritis")
    panic_minimum_age_years: Optional[int] = Field(
        default=18,
        description="Umur minimum pemakaian ambang; null bila tidak ada ambang kritis yang ditinjau",
    )
    description: str

class LoincDictionaryResponse(BaseModel):
    total_standard_tests: int
    tests: List[LoincDictionaryItemSchema]

    @classmethod
    def from_entries(cls, entries: Sequence[dict[str, Any]]) -> "LoincDictionaryResponse":
        return cls(
            total_standard_tests=len(entries),
            tests=[
                LoincDictionaryItemSchema(
                    canonical_name=entry["canonical_name"],
                    loinc_code=entry["loinc_code"],
                    aliases=entry["aliases"],
                    unit=entry["unit"],
                    male_range=entry["male_range"],
                    female_range=entry["female_range"],
                    panic_min=entry["panic_min"],
                    panic_max=entry["panic_max"],
                    panic_min_inclusive=entry.get("panic_min_inclusive", True),
                    panic_max_inclusive=entry.get("panic_max_inclusive", True),
                    panic_minimum_age_years=(
                        18 if entry["panic_min"] is not None or entry["panic_max"] is not None else None
                    ),
                    description=entry["description"],
                )
                for entry in entries
            ],
        )
