from app.core.errors import EntityNotFoundException
from app.core.errors import ThirdPartyServiceError
from app.presentation.patient_security import (
    get_current_user_id, get_patient_access, authorize_patient,
)
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from fastapi import APIRouter, Depends, HTTPException, status
from app.application.dtos.soap_dtos import GenerateSoapInput, ExportSoapDocumentInput
from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
from app.application.use_cases.render_soap_document import RenderSoapDocumentUseCase
from app.presentation.api.v1.schemas.soap_schemas import (
    SoapPreviewRequest, SoapPreviewResponse, SoapExportRequest, SoapExportResponse
)
from app.presentation.dependencies import (
    get_generate_soap_preview_use_case, get_render_soap_document_use_case
)
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.patient_consent_security import require_patient_consent

router = APIRouter(prefix="/soap", tags=["SOAP & RME Permenkes No. 24/2022"])

@router.post(
    "/preview", response_model=SoapPreviewResponse, status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("soap_preview", per_minute=15, per_hour=60))],
)
async def preview_soap_record(
    req: SoapPreviewRequest,
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: GenerateSoapPreviewUseCase = Depends(get_generate_soap_preview_use_case)
):
    await authorize_patient(access, authenticated_user, req.user_id, req.consultation_id)
    inp = GenerateSoapInput(
        user_id=authenticated_user, consultation_id=req.consultation_id,
        patient_latitude=req.patient_latitude, patient_longitude=req.patient_longitude
    )
    try:
        res = await use_case.execute(inp)
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Pratinjau belum berhasil disimpan. Periksa koneksi lalu coba lagi.") from None
    return SoapPreviewResponse(**vars(res))

@router.post(
    "/export", response_model=SoapExportResponse, status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("soap_export", per_minute=10, per_hour=30))],
)
async def export_soap_document(
    req: SoapExportRequest,
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: RenderSoapDocumentUseCase = Depends(get_render_soap_document_use_case)
):
    inp = ExportSoapDocumentInput(record_id=req.record_id, format=req.format, user_id=authenticated_user)
    try:
        res = await use_case.execute(inp)
    except ThirdPartyServiceError:
        raise HTTPException(
            status_code=503,
            detail="Dokumen SOAP belum dapat dimuat. Periksa koneksi lalu coba lagi.",
        ) from None
    except EntityNotFoundException:
        raise HTTPException(404, "Dokumen rekam medis tidak tersedia.") from None
    return SoapExportResponse(**vars(res))
