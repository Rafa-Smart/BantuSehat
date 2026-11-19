from app.presentation.patient_security import (
    get_current_user_id, get_patient_access, authorize_patient,
)
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from app.application.dtos.wound_dtos import WoundScanInput
from app.application.use_cases.analyze_wound import AnalyzeWoundUseCase
from app.presentation.api.v1.schemas.wound_schemas import WoundScanResponse, FirstAidStepSchema
from app.presentation.api.v1.schemas.chat_schemas import CitationSchema
from app.presentation.dependencies import get_analyze_wound_use_case
from app.core.errors import ThirdPartyServiceError
from app.presentation.api.v1.upload_validation import (
    validate_image_signature,
    validate_upload_metadata,
    validate_upload_size,
)
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.patient_consent_security import require_patient_consent

router = APIRouter(prefix="/wound", tags=["WoundScan & First Aid Protocol"])

@router.post(
    "/analyze", response_model=WoundScanResponse, status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("wound_scan", per_minute=5, per_hour=30))],
)
async def analyze_wound(
    file: UploadFile = File(..., description="Foto luka (JPEG/PNG)"),
    user_id: Optional[str] = Form(None, description="Opsional; harus sesuai token"),
    consultation_id: Optional[str] = Form(None),
    patient_notes: Optional[str] = Form(None),
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: AnalyzeWoundUseCase = Depends(get_analyze_wound_use_case)
):
    """Menganalisis foto luka, mendeteksi infeksi & risiko tetanus, serta memberikan panduan first aid."""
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
        inp = WoundScanInput(
            user_id=authenticated_user,
            image_bytes=image_bytes,
            consultation_id=consultation_id,
            patient_notes=patient_notes
        )
        res = await use_case.execute(inp)
    except ThirdPartyServiceError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Layanan analisis gambar sedang tidak tersedia. Silakan coba lagi nanti.",
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))

    return WoundScanResponse(
        record_id=res.record_id,
        user_id=res.user_id,
        wound_type=res.wound_type,
        healing_phase=res.healing_phase.value if res.healing_phase else None,
        estimated_healing_min_days=res.estimated_healing_min_days,
        estimated_healing_max_days=res.estimated_healing_max_days,
        infection_signs=res.infection_signs,
        tetanus_risk=res.tetanus_risk,
        emergency_level=res.emergency_level,
        clinical_summary=res.clinical_summary,
        first_aid_steps=[FirstAidStepSchema(**s.__dict__) for s in res.first_aid_steps],
        anti_myth_warnings=res.anti_myth_warnings,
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
