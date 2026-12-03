from app.core.errors import EntityNotFoundException
from app.core.errors import ThirdPartyServiceError
from app.presentation.patient_security import (
    get_current_user_id, get_patient_access, authorize_patient,
)
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from fastapi import APIRouter, Depends, HTTPException, status
import re
from app.application.dtos.soap_dtos import GenerateSoapInput, ExportSoapDocumentInput
from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
from app.application.use_cases.render_soap_document import RenderSoapDocumentUseCase
from app.presentation.api.v1.schemas.soap_schemas import (
    SoapPreviewRequest, SoapPreviewResponse, SoapExportRequest, SoapExportResponse,
    SoapHistoryResponse, SoapHistoryItemResponse,
)
from app.presentation.dependencies import (
    get_generate_soap_preview_use_case, get_render_soap_document_use_case, get_soap_repository,
)
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.patient_consent_security import require_patient_consent

router = APIRouter(prefix="/soap", tags=["SOAP & RME Permenkes No. 24/2022"])


def _soap_record_response(record) -> SoapPreviewResponse:
    duration_text = record.subjective.onset_duration or ""
    duration_match = re.match(r"^(\d+)\s+hari", duration_text.strip(), re.IGNORECASE)
    return SoapPreviewResponse(
        record_id=record.id,
        record_number=record.record_number,
        patient_name=record.patient_name,
        patient_nik_masked=record.patient_nik_masked,
        patient_age=record.patient_age,
        patient_gender=record.patient_gender,
        created_at=record.created_at,
        subjective={
            "chief_complaint": record.subjective.chief_complaint,
            "history_of_present_illness": record.subjective.history_of_present_illness,
            "duration_days": int(duration_match.group(1)) if duration_match else None,
            "onset_duration": record.subjective.onset_duration,
            "allergies": record.subjective.allergies,
            "chronic_conditions": record.subjective.chronic_conditions,
            "pain_scale": record.subjective.pain_scale,
        },
        objective={
            "vital_signs": record.objective.vital_signs,
            "lab_findings": record.objective.lab_findings,
            "skin_findings": record.objective.skin_findings,
            "wound_findings": record.objective.wound_findings,
        },
        assessment={
            "primary_diagnosis": record.assessment.primary_diagnosis,
            "differential_diagnoses": record.assessment.differential_diagnoses,
            "triage_urgency": record.assessment.triage_urgency,
            "is_emergency": record.assessment.is_emergency,
            "clinical_summary": record.assessment.clinical_summary,
            "cited_guidelines": record.assessment.cited_guidelines,
        },
        plan={
            "prescribed_medications": record.plan.prescribed_medications,
            "first_aid_and_care": record.plan.first_aid_and_care,
            "referral_facility": record.plan.referral_facility,
            "doctor_instructions": record.plan.doctor_instructions,
        },
        integrity_hash_sha256=record.integrity_hash_sha256,
        verification_url=record.verification_url,
        legal_disclaimer=record.legal_disclaimer,
    )


@router.get(
    "/history",
    response_model=SoapHistoryResponse,
    dependencies=[Depends(require_patient_consent)],
)
async def list_soap_history(
    authenticated_user: str = Depends(get_current_user_id),
    repository: BaseSoapRepository = Depends(get_soap_repository),
):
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
            clinical_summary=record.assessment.clinical_summary,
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
):
    try:
        record = await repository.get_soap_record(record_id)
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Dokumen SOAP belum dapat dimuat.") from None
    if record is None or record.user_id != authenticated_user:
        raise HTTPException(status_code=404, detail="Dokumen SOAP tidak ditemukan.")
    return _soap_record_response(record)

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
