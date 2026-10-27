import os
import shutil
import tempfile
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, UploadFile, status

from app.application.dtos.lab_dtos import LabScanInput
from app.application.use_cases.normalize_lab_report import NormalizeLabReportUseCase
from app.infrastructure.standards.loinc_kemenkes_dictionary import LOINC_KEMENKES_MASTER
from app.presentation.api.v1.schemas.chat_schemas import CitationSchema
from app.presentation.api.v1.schemas.lab_schemas import (
    LabScanTextRequest,
    LabScanResponse,
    LabTestItemSchema,
    LoincDictionaryResponse,
    LoincDictionaryItemSchema
)
from app.presentation.dependencies import get_normalize_lab_report_use_case

router = APIRouter(prefix="/lab", tags=["LabScan & LOINC Normalization"])

@router.post("/scan-text", response_model=LabScanResponse, status_code=status.HTTP_200_OK)
async def scan_lab_text(
    payload: LabScanTextRequest,
    use_case: NormalizeLabReportUseCase = Depends(get_normalize_lab_report_use_case)
):
    """Mengekstrak dan menormalisasi teks hasil tes darah (OCR Edge / ML Kit)."""
    inp = LabScanInput(
        user_id=payload.user_id,
        raw_text=payload.raw_text,
        gender=payload.gender,
        consultation_id=payload.consultation_id
    )
    res = await use_case.execute(inp)
    return LabScanResponse(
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
                original_line=it.original_line
            ) for it in res.items
        ],
        total_tests=res.total_tests,
        abnormal_count=res.abnormal_count,
        panic_count=res.panic_count,
        has_panic_alert=res.has_panic_alert,
        clinical_summary=res.clinical_summary,
        record_ids=res.record_ids,
        citations=[
            CitationSchema(
                source_title=c.source_title,
                source_chapter=c.source_chapter or "",
                page_number=c.page_number,
                source_url=c.source_url or ""
            ) for c in res.citations
        ]
    )


@router.post("/upload-doc", response_model=LabScanResponse, status_code=status.HTTP_200_OK)
async def upload_lab_document(
    file: UploadFile = File(..., description="Berkas PDF/DOCX/XLSX lembar lab"),
    user_id: str = Form(..., description="UUID pengguna"),
    gender: str = Form("male", description="'male' atau 'female'"),
    consultation_id: Optional[str] = Form(None),
    use_case: NormalizeLabReportUseCase = Depends(get_normalize_lab_report_use_case)
):
    """Memproses berkas dokumen lokal via MarkItDown tanpa token waste."""
    suffix = Path(file.filename).suffix if file.filename else ".pdf"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    try:
        inp = LabScanInput(
            user_id=user_id,
            file_path=tmp_path,
            gender=gender,
            consultation_id=consultation_id
        )
        res = await use_case.execute(inp)
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

    return LabScanResponse(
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
                original_line=it.original_line
            ) for it in res.items
        ],
        total_tests=res.total_tests,
        abnormal_count=res.abnormal_count,
        panic_count=res.panic_count,
        has_panic_alert=res.has_panic_alert,
        clinical_summary=res.clinical_summary,
        record_ids=res.record_ids,
        citations=[
            CitationSchema(
                source_title=c.source_title,
                source_chapter=c.source_chapter or "",
                page_number=c.page_number,
                source_url=c.source_url or ""
            ) for c in res.citations
        ]
    )


@router.get("/dictionary", response_model=LoincDictionaryResponse, status_code=status.HTTP_200_OK)
async def get_loinc_dictionary():
    """Mengambil kamus referensi standar LOINC Kemenkes RI untuk tes darah."""
    return LoincDictionaryResponse(
        total_standard_tests=len(LOINC_KEMENKES_MASTER),
        tests=[
            LoincDictionaryItemSchema(
                canonical_name=d["canonical_name"],
                loinc_code=d["loinc_code"],
                aliases=d["aliases"],
                unit=d["unit"],
                male_range=d["male_range"],
                female_range=d["female_range"],
                panic_min=d["panic_min"],
                panic_max=d["panic_max"],
                description=d["description"]
            )
            for d in LOINC_KEMENKES_MASTER
        ]
    )
