from fastapi import APIRouter, Depends, HTTPException, status

from app.application.dtos.soap_dtos import ExportSoapDocumentInput, GenerateSoapInput
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
from app.application.use_cases.render_soap_document import RenderSoapDocumentUseCase
from app.application.use_cases.share_soap_record import ShareSoapRecordUseCase
from app.core.errors import EntityNotFoundException, ThirdPartyServiceError
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.presentation.api.v1.routers.soap.mappers import _soap_record_response
from app.presentation.api.v1.routers.soap.patient_identity import attach_owner_view
from app.presentation.api.v1.routers.soap.scan_media import attach_snapshot_images
from app.presentation.api.v1.schemas.soap_schemas import (
    SoapExportRequest,
    SoapExportResponse,
    SoapHistoryItemResponse,
    SoapHistoryResponse,
    SoapPreviewRequest,
    SoapPreviewResponse,
)
from app.presentation.dependencies import (
    get_generate_soap_preview_use_case,
    get_render_soap_document_use_case,
    get_soap_repository,
    get_soap_share_use_case,
)
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.patient_security import (
    authorize_patient,
    get_current_user_id,
    get_patient_access,
)
from app.presentation.rate_limiting import patient_rate_limit

# Registered between the sharing and evidence routers to keep the original route order.
doctor_router = APIRouter()
router = APIRouter()


@doctor_router.get("/doctor/history")
async def doctor_soap_history(user_id: str = Depends(get_current_user_id),
                              use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)):
    try:
        if await use_case.shares.doctor_role(user_id) not in ("doctor", "doctor_applicant"):
            raise HTTPException(403, "Akun dokter diperlukan.")
        return {"records": await attach_snapshot_images(await use_case.shares.list_copies(user_id))}
    except ThirdPartyServiceError:
        raise HTTPException(503, "Riwayat SOAP dokter belum dapat dimuat.") from None


@router.get(
    "/history",
    response_model=SoapHistoryResponse,
    dependencies=[Depends(require_patient_consent)],
)
async def list_soap_history(
    authenticated_user: str = Depends(get_current_user_id),
    repository: BaseSoapRepository = Depends(get_soap_repository),
) -> SoapHistoryResponse:
    try:
        records = await repository.list_soap_records(authenticated_user)
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Riwayat SOAP belum dapat dimuat.") from None
    return SoapHistoryResponse(records=[
        SoapHistoryItemResponse(
            record_id=record.id,
            record_number=record.record_number,
            created_at=record.created_at,
            consultation_id=record.consultation_id,
            chief_complaint=record.subjective.chief_complaint,
            clinical_summary=getattr(record, "unified_summary", "") or record.assessment.clinical_summary,
            version=getattr(record, "version", 1) or 1,
            entries_count=len(getattr(record, "entries", None) or []),
        )
        for record in records
    ])


@router.get(
    "/history/{record_id}",
    response_model=SoapPreviewResponse,
    dependencies=[Depends(require_patient_consent)],
)
async def get_soap_history_record(
    record_id: str,
    authenticated_user: str = Depends(get_current_user_id),
    repository: BaseSoapRepository = Depends(get_soap_repository),
) -> SoapPreviewResponse:
    try:
        record = await repository.get_soap_record(record_id)
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Dokumen SOAP belum dapat dimuat.") from None
    if record is None or record.user_id != authenticated_user:
        raise HTTPException(status_code=404, detail="Dokumen SOAP tidak ditemukan.")
    return await attach_owner_view(_soap_record_response(record), authenticated_user)


@router.post(
    "/preview", response_model=SoapPreviewResponse, status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("soap_preview", per_minute=15, per_hour=60))],
)
async def preview_soap_record(
    req: SoapPreviewRequest,
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: GenerateSoapPreviewUseCase = Depends(get_generate_soap_preview_use_case)
) -> SoapPreviewResponse:
    await authorize_patient(access, authenticated_user, req.user_id, req.consultation_id)
    inp = GenerateSoapInput(
        user_id=authenticated_user, consultation_id=req.consultation_id,
        patient_latitude=req.patient_latitude, patient_longitude=req.patient_longitude,
        require_clinical_data=True,
        manual_note=req.manual_note.strip() if req.manual_note and req.manual_note.strip() else None,
        lab_record_ids=req.lab_record_ids,
        skin_record_ids=req.skin_record_ids,
        wound_record_ids=req.wound_record_ids,
    )
    try:
        res = await use_case.execute(inp)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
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
) -> SoapExportResponse:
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
