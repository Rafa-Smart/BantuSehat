from app.presentation.patient_security import (
    get_current_user_id, get_patient_access, authorize_patient,
)
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from app.application.dtos.skin_dtos import SkinScanInput
from app.application.use_cases.analyze_skin_lesion import AnalyzeSkinLesionUseCase
from app.presentation.api.v1.schemas.skin_schemas import SkinScanResponse, ABCDEAssessmentSchema
from app.presentation.api.v1.schemas.chat_schemas import CitationSchema
from app.presentation.dependencies import get_analyze_skin_lesion_use_case
from app.core.errors import ThirdPartyServiceError
from app.presentation.api.v1.upload_validation import (
    validate_image_signature,
    validate_upload_metadata,
    validate_upload_size,
)
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.patient_consent_security import require_patient_consent

router = APIRouter(prefix="/skin", tags=["DermaScan & Skin Cancer Screening"])

@router.post(
    "/analyze", response_model=SkinScanResponse, status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("skin_scan", per_minute=3, per_hour=20))],
)
async def analyze_skin_lesion(
    file: UploadFile = File(..., description="Foto lesi kulit (JPEG/PNG)"),
    user_id: Optional[str] = Form(None, description="Opsional; harus sesuai token"),
    consultation_id: Optional[str] = Form(None),
    patient_notes: Optional[str] = Form(None),
    evolving_signs: Optional[bool] = Form(None, description="Perubahan lesi menurut laporan pasien; kosong berarti belum diketahui"),
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: AnalyzeSkinLesionUseCase = Depends(get_analyze_skin_lesion_use_case)
):
    """Menganalisis lesi kulit dengan evaluasi ABCDE dan perkiraan area fokus model."""
    await authorize_patient(access, authenticated_user, user_id, consultation_id)
    try:
        extension = validate_upload_metadata(
            file,
            allowed_extensions={".jpg", ".jpeg", ".png", ".webp"},
            allowed_content_types={"image/jpeg", "image/png", "image/webp"},
        )
        image_bytes = await file.read(10 * 1024 * 1024 + 1)
        validate_upload_size(len(image_bytes))
        validate_image_signature(image_bytes, extension)
        inp = SkinScanInput(
            user_id=authenticated_user,
            image_bytes=image_bytes,
            consultation_id=consultation_id,
            patient_notes=patient_notes,
            evolving_signs=evolving_signs,
        )
        res = await use_case.execute(inp)
    except ThirdPartyServiceError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Layanan analisis gambar sedang tidak tersedia. Silakan coba lagi nanti.",
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))

    return SkinScanResponse(
        record_id=res.record_id,
        user_id=res.user_id,
        predicted_class=res.predicted_class,
        confidence=res.confidence,
        risk_level=res.risk_level.value,
        abcde=ABCDEAssessmentSchema(**res.abcde.__dict__),
        focus_overlay_base64=res.focus_overlay_base64,
        visualization_type="approximate_focus_box",
        gradcam_base64=res.focus_overlay_base64,
        kemenkes_triage_guideline=res.kemenkes_triage_guideline,
        medical_disclaimer=res.medical_disclaimer,
        citations=[
            CitationSchema(
                source_title=c.source_title,
                source_chapter=c.source_chapter or "",
                page_number=c.page_number,
                source_url=c.source_url or ""
            ) for c in res.citations
        ]
    )
