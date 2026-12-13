from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status

from app.application.dtos.skin_dtos import SkinScanInput
from app.application.use_cases.analyze_skin_lesion import AnalyzeSkinLesionUseCase
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from app.core.errors import ThirdPartyServiceError
from app.presentation.api.v1.schemas.skin_schemas import SkinScanHistoryItemSchema, SkinScanResponse
from app.application.use_cases.list_scan_history import ListSkinScanHistoryUseCase
from app.presentation.api.v1.upload_validation import read_validated_image_upload
from app.presentation.dependencies import get_analyze_skin_lesion_use_case, get_skin_scan_history_use_case
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.patient_security import (
    authorize_patient,
    get_current_user_id,
    get_patient_access,
)
from app.presentation.rate_limiting import patient_rate_limit

router = APIRouter(prefix="/skin", tags=["DermaScan & Skin Cancer Screening"])


@router.get(
    "/history",
    response_model=list[SkinScanHistoryItemSchema],
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("skin_history", per_minute=20, per_hour=200)),
    ],
)
async def list_skin_history(
    limit: int = Query(20, ge=1, le=50),
    authenticated_user: str = Depends(get_current_user_id),
    use_case: ListSkinScanHistoryUseCase = Depends(get_skin_scan_history_use_case),
):
    try:
        return await use_case.execute(authenticated_user, limit)
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Riwayat DermaScan sementara tidak tersedia.")


@router.post(
    "/analyze",
    response_model=SkinScanResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("skin_scan", per_minute=3, per_hour=20)),
    ],
)
async def analyze_skin_lesion(
    file: UploadFile = File(..., description="Foto lesi kulit (JPEG/PNG)"),
    user_id: Optional[str] = Form(None, description="Opsional; harus sesuai token"),
    consultation_id: Optional[str] = Form(None),
    patient_notes: Optional[str] = Form(None),
    evolving_signs: Optional[bool] = Form(
        None,
        description="Perubahan lesi menurut laporan pasien; kosong berarti belum diketahui",
    ),
    include_profile: bool = Form(False, description="Sertakan data profil medis sebagai konteks analisis"),
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: AnalyzeSkinLesionUseCase = Depends(get_analyze_skin_lesion_use_case),
):
    """Menganalisis lesi kulit dengan evaluasi ABCDE dan perkiraan area fokus model."""
    await authorize_patient(access, authenticated_user, user_id, consultation_id)
    try:
        image_bytes = await read_validated_image_upload(file)
        inp = SkinScanInput(
            user_id=authenticated_user,
            image_bytes=image_bytes,
            consultation_id=consultation_id,
            patient_notes=patient_notes,
            evolving_signs=evolving_signs,
            include_profile=include_profile,
        )
        res = await use_case.execute(inp)
    except ThirdPartyServiceError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Layanan analisis gambar sedang tidak tersedia. Silakan coba lagi nanti.",
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc))

    return SkinScanResponse.from_result(res)
