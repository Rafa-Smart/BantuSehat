from app.presentation.patient_security import (
    get_current_user_id, get_patient_access, authorize_patient,
)
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
import os
import shutil
import tempfile
from pathlib import Path
from typing import Optional, Literal
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from app.core.errors import ThirdPartyServiceError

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
from app.presentation.api.v1.upload_validation import (
    MAX_MEDICAL_UPLOAD_BYTES,
    validate_upload_metadata,
    validate_upload_size,
    validate_medical_document_file,
)
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.patient_consent_security import require_patient_consent

router = APIRouter(prefix="/lab", tags=["LabScan & LOINC Normalization"])

@router.post(
    "/scan-text", response_model=LabScanResponse, status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("lab_scan", per_minute=12, per_hour=60))],
)
async def scan_lab_text(
    payload: LabScanTextRequest,
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: NormalizeLabReportUseCase = Depends(get_normalize_lab_report_use_case)
):
    """Mengekstrak dan menormalisasi teks hasil tes darah (OCR Edge / ML Kit)."""
    await authorize_patient(access, authenticated_user, payload.user_id, payload.consultation_id)
    inp = LabScanInput(
        user_id=authenticated_user,
        raw_text=payload.raw_text,
        gender=payload.gender,
        consultation_id=payload.consultation_id
    )
    try:
        res = await use_case.execute(inp)
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Hasil belum berhasil disimpan. Periksa koneksi lalu coba lagi.") from None
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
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


@router.post(
    "/upload-doc", response_model=LabScanResponse, status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("lab_upload", per_minute=5, per_hour=30))],
)
async def upload_lab_document(
    file: UploadFile = File(..., description="Berkas PDF/DOCX/XLSX lembar lab"),
    user_id: Optional[str] = Form(None, description="Opsional; harus sesuai token"),
    gender: Literal["male", "female"] = Form(..., description="Jenis acuan laboratorium"),
    consultation_id: Optional[str] = Form(None),
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: NormalizeLabReportUseCase = Depends(get_normalize_lab_report_use_case)
):
    """Memproses berkas dokumen lokal via MarkItDown tanpa token waste."""
    await authorize_patient(access, authenticated_user, user_id, consultation_id)
    suffix = validate_upload_metadata(
        file,
        allowed_extensions={".pdf", ".docx", ".xlsx", ".png", ".jpg", ".jpeg"},
        allowed_content_types={
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "image/png",
            "image/jpeg",
        },
    )
    tmp_path: Optional[str] = None
    total_size = 0
    prefix = bytearray()
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp_path = tmp.name
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                total_size += len(chunk)
                if total_size > MAX_MEDICAL_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        detail="Ukuran berkas medis maksimal 10 MB.",
                    )
                if len(prefix) < 16:
                    prefix.extend(chunk[:16 - len(prefix)])
                tmp.write(chunk)
        validate_upload_size(total_size)
        # Lab reports may be image scans. Fully decode them and enforce the
        # same pixel-count limits as DermaScan/WoundScan before conversion.
        validate_medical_document_file(tmp_path, bytes(prefix), suffix)
        inp = LabScanInput(
            user_id=authenticated_user,
            file_path=tmp_path,
            gender=gender,
            consultation_id=consultation_id
        )
        try:
            res = await use_case.execute(inp)
        except ThirdPartyServiceError:
            raise HTTPException(status_code=503, detail="Hasil belum berhasil disimpan. Periksa koneksi lalu coba lagi.") from None
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
    finally:
        if tmp_path and os.path.exists(tmp_path):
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
