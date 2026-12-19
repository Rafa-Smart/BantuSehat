from typing import Literal, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.ip_rate_limiting import ip_rate_limit
from app.application.dtos.lab_dtos import LabScanInput
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from app.application.use_cases.get_loinc_dictionary import GetLoincDictionaryUseCase
from app.application.use_cases.normalize_lab_report import NormalizeLabReportUseCase
from app.core.errors import ThirdPartyServiceError
from app.presentation.api.v1.schemas.lab_schemas import (
    LabScanResponse,
    LabScanTextRequest,
    LoincDictionaryResponse,
)
from app.presentation.api.v1.upload_validation import validated_medical_document_tempfile
from app.presentation.dependencies import (
    get_loinc_dictionary_use_case,
    get_normalize_lab_report_use_case,
)
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.patient_security import (
    authorize_patient,
    get_current_user_id,
    get_patient_access,
)

router = APIRouter(prefix="/lab", tags=["LabScan & LOINC Normalization"])


async def _execute_lab_normalization(
    use_case: NormalizeLabReportUseCase,
    inp: LabScanInput,
) -> LabScanResponse:
    try:
        res = await use_case.execute(inp)
    except ThirdPartyServiceError:
        raise HTTPException(
            status_code=503,
            detail="Hasil belum berhasil disimpan. Periksa koneksi lalu coba lagi.",
        ) from None
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return LabScanResponse.from_result(res)


@router.post(
    "/scan-text",
    response_model=LabScanResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("lab_scan", per_minute=12, per_hour=60)),
    ],
)
async def scan_lab_text(
    payload: LabScanTextRequest,
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: NormalizeLabReportUseCase = Depends(get_normalize_lab_report_use_case),
):
    """Mengekstrak dan menormalisasi teks hasil tes darah (OCR Edge / ML Kit)."""
    await authorize_patient(access, authenticated_user, payload.user_id, payload.consultation_id)
    inp = LabScanInput(
        user_id=authenticated_user,
        raw_text=payload.raw_text,
        gender=payload.gender,
        patient_age_years=payload.patient_age_years,
        consultation_id=payload.consultation_id,
    )
    return await _execute_lab_normalization(use_case, inp)


@router.post(
    "/upload-doc",
    response_model=LabScanResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("lab_upload", per_minute=5, per_hour=30)),
    ],
)
async def upload_lab_document(
    file: UploadFile = File(..., description="Berkas PDF/DOCX/XLSX lembar lab"),
    user_id: Optional[str] = Form(None, description="Opsional; harus sesuai token"),
    gender: Literal["male", "female"] = Form(..., description="Jenis acuan laboratorium"),
    patient_age_years: int = Form(..., ge=0, le=120),
    consultation_id: Optional[str] = Form(None),
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: NormalizeLabReportUseCase = Depends(get_normalize_lab_report_use_case),
):
    """Memproses berkas dokumen lokal via MarkItDown tanpa token waste."""
    await authorize_patient(access, authenticated_user, user_id, consultation_id)
    async with validated_medical_document_tempfile(file) as tmp_path:
        inp = LabScanInput(
            user_id=authenticated_user,
            file_path=tmp_path,
            gender=gender,
            patient_age_years=patient_age_years,
            consultation_id=consultation_id,
        )
        return await _execute_lab_normalization(use_case, inp)


@router.get(
    "/dictionary",
    response_model=LoincDictionaryResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(ip_rate_limit("lab_dictionary", per_minute=120))],
)
async def get_loinc_dictionary(
    use_case: GetLoincDictionaryUseCase = Depends(get_loinc_dictionary_use_case),
):
    """Mengambil kamus referensi standar LOINC Kemenkes RI untuk tes darah."""
    return LoincDictionaryResponse.from_entries(use_case.execute())
