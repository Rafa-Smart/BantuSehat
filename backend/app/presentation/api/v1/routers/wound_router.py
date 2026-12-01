from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from app.application.dtos.wound_dtos import WoundScanInput
from app.application.use_cases.analyze_wound import AnalyzeWoundUseCase
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from app.core.errors import ThirdPartyServiceError
from app.presentation.api.v1.schemas.wound_schemas import WoundScanResponse
from app.presentation.api.v1.upload_validation import read_validated_image_upload
from app.presentation.dependencies import get_analyze_wound_use_case
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.patient_security import (
    authorize_patient,
    get_current_user_id,
    get_patient_access,
)
from app.presentation.rate_limiting import patient_rate_limit

router = APIRouter(prefix="/wound", tags=["WoundScan & First Aid Protocol"])


@router.post(
    "/analyze",
    response_model=WoundScanResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("wound_scan", per_minute=5, per_hour=30)),
    ],
)
async def analyze_wound(
    file: UploadFile = File(..., description="Foto luka (JPEG/PNG)"),
    user_id: Optional[str] = Form(None, description="Opsional; harus sesuai token"),
    consultation_id: Optional[str] = Form(None),
    patient_notes: Optional[str] = Form(None),
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: AnalyzeWoundUseCase = Depends(get_analyze_wound_use_case),
):
    """Menganalisis foto luka, mendeteksi infeksi & risiko tetanus, serta memberikan panduan first aid."""
    await authorize_patient(access, authenticated_user, user_id, consultation_id)
    try:
        image_bytes = await read_validated_image_upload(file)
        inp = WoundScanInput(
            user_id=authenticated_user,
            image_bytes=image_bytes,
            consultation_id=consultation_id,
            patient_notes=patient_notes,
        )
        res = await use_case.execute(inp)
    except ThirdPartyServiceError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Layanan analisis gambar sedang tidak tersedia. Silakan coba lagi nanti.",
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc))

    return WoundScanResponse.from_result(res)
