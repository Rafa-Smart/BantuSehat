from app.core.errors import EntityNotFoundException
from app.core.errors import ThirdPartyServiceError
from app.presentation.patient_security import (
    get_current_user_id, get_patient_access, authorize_patient,
)
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from fastapi import APIRouter, Depends, HTTPException, status
import re
from typing import Optional
from app.application.dtos.soap_dtos import GenerateSoapInput, ExportSoapDocumentInput
from app.application.use_cases.collect_soap_evidence import (
    CollectSoapEvidenceUseCase,
    SoapSourcesInput,
)
from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
from app.application.use_cases.render_soap_document import RenderSoapDocumentUseCase
from app.application.use_cases.save_to_soap import SaveToSoapInput, SaveToSoapUseCase
from app.presentation.api.v1.schemas.soap_schemas import (
    EvidenceItemResponse,
    SoapEntryResponse,
    SoapEvidencePreviewResponse,
    SoapExportRequest,
    SoapExportResponse,
    SoapHistoryItemResponse,
    SoapHistoryResponse,
    SoapPreviewRequest,
    SoapPreviewResponse,
    SoapSaveRequest,
    SoapShareOptionsRequest,
    SoapSourcesRequest,
)
from app.presentation.dependencies import (
    get_collect_soap_evidence_use_case,
    get_generate_soap_preview_use_case,
    get_render_soap_document_use_case,
    get_save_to_soap_use_case,
    get_soap_repository,
)
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.patient_consent_security import require_patient_consent
from app.application.use_cases.share_soap_record import ShareSoapRecordUseCase
from app.composition.container import get_soap_share_use_case
from app.core.config import get_settings
from fastapi import Response
from pydantic import BaseModel

router = APIRouter(prefix="/soap", tags=["SOAP & RME Permenkes No. 24/2022"])


class SessionSoapRequest(BaseModel):
    record_id: str


@router.post("/session/{appointment_id}")
async def send_session_soap(appointment_id: str, body: SessionSoapRequest,
                            user_id: str = Depends(get_current_user_id),
                            use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)):
    try:
        await use_case.send_private(appointment_id, body.record_id, user_id)
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "SOAP sesi belum dapat dikirim.") from None
    return {"sent": True}


@router.get("/session/{appointment_id}")
async def get_session_soap(appointment_id: str, user_id: str = Depends(get_current_user_id),
                           use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)):
    try:
        records = await use_case.private_records(appointment_id, user_id)
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "SOAP sesi belum dapat dimuat.") from None
    return {"records": [_soap_record_response(record) for record in records]}


@router.post("/session/{appointment_id}/{record_id}/save")
async def save_session_soap(appointment_id: str, record_id: str,
                            user_id: str = Depends(get_current_user_id),
                            use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)):
    try:
        copy = await use_case.save_private(appointment_id, record_id, user_id)
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "SOAP sesi belum dapat disimpan.") from None
    return {"copy_id": copy["id"], "saved_at": copy["saved_at"]}


@router.post("/history/{record_id}/share")
async def share_soap_record(
    record_id: str,
    payload: Optional[SoapShareOptionsRequest] = None,
    user_id: str = Depends(get_current_user_id),
    use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case),
):
    try:
        opts = payload.model_dump() if payload is not None else None
        token, share = await use_case.create(record_id, user_id, share_options=opts)
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "Tautan SOAP belum dapat dibuat.") from None
    return {
        "share_id": share["id"],
        "url": f"{get_settings().PUBLIC_WEB_URL.rstrip('/')}/soap/share#token={token}",
        "created_at": share["created_at"],
        "share_options": share.get("share_options"),
    }


@router.get("/history/{record_id}/share")
async def soap_share_status(record_id: str, user_id: str = Depends(get_current_user_id),
                            use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)):
    try:
        record = await use_case.records.get_soap_record(record_id)
        if record is None or record.user_id != user_id:
            raise HTTPException(404, "SOAP tidak ditemukan.")
        share = await use_case.shares.active_for_record(record_id, user_id)
        return {"active": bool(share), "created_at": share["created_at"] if share else None}
    except ThirdPartyServiceError:
        raise HTTPException(503, "Status QR SOAP belum dapat dimuat.") from None


@router.delete("/history/{record_id}/share")
async def revoke_soap_share(record_id: str, user_id: str = Depends(get_current_user_id),
                            use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)):
    try:
        share = await use_case.shares.active_for_record(record_id, user_id)
        if not share or not await use_case.shares.revoke(share["id"], user_id):
            raise HTTPException(404, "Tautan SOAP aktif tidak ditemukan.")
        return {"revoked": True}
    except ThirdPartyServiceError:
        raise HTTPException(503, "Akses SOAP belum dapat dicabut.") from None


@router.get("/share/{token}", response_model=SoapPreviewResponse)
async def view_shared_soap(token: str, response: Response,
                           use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)):
    response.headers.update({"Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer"})
    try:
        bundle = await use_case.view_bundle(token)
        return _soap_record_response(
            bundle["soap"],
            latest_medical_profile=bundle.get("latest_medical_profile"),
            share_options=bundle.get("share_options"),
        )
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "SOAP belum dapat dibuka.") from None


@router.post("/share/{token}/save")
async def save_shared_soap(token: str, user_id: str = Depends(get_current_user_id),
                           use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)):
    try:
        copy = await use_case.save(token, user_id)
    except PermissionError as exc:
        raise HTTPException(403, str(exc)) from None
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "SOAP belum dapat disimpan.") from None
    return {"copy_id": copy["id"], "saved_at": copy["saved_at"]}


@router.get("/doctor/history")
async def doctor_soap_history(user_id: str = Depends(get_current_user_id),
                              use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)):
    try:
        if await use_case.shares.doctor_role(user_id) not in ("doctor", "doctor_applicant"):
            raise HTTPException(403, "Akun dokter diperlukan.")
        return {"records": await use_case.shares.list_copies(user_id)}
    except ThirdPartyServiceError:
        raise HTTPException(503, "Riwayat SOAP dokter belum dapat dimuat.") from None


def _soap_record_response(
    record,
    latest_medical_profile=None,
    share_options=None,
) -> SoapPreviewResponse:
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
            "regular_medications": list(getattr(record, "regular_medications", []) or []),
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
        latest_medical_profile=latest_medical_profile,
        share_options=share_options,
        entries=[
            SoapEntryResponse(
                entry_id=entry.entry_id,
                created_at=entry.created_at,
                sources=entry.sources,
                subjective_narrative=entry.subjective_narrative,
                objective_narrative=entry.objective_narrative,
                assessment_narrative=entry.assessment_narrative,
                plan_narrative=entry.plan_narrative,
                evidence_refs=entry.evidence_refs,
                ai_status=entry.ai_status,
                completeness_warnings=entry.completeness_warnings,
            )
            for entry in (getattr(record, "entries", None) or [])
        ],
        unified_summary=getattr(record, "unified_summary", "") or "",
        version=getattr(record, "version", 1) or 1,
        regular_medications=list(getattr(record, "regular_medications", []) or []),
        ai_status=getattr(record, "ai_status", "template") or "template",
    )


def _to_sources_input(user_id: str, sources: SoapSourcesRequest) -> SoapSourcesInput:
    return SoapSourcesInput(
        user_id=user_id,
        consultation_id=sources.consultation_id,
        screening_record_id=sources.screening_record_id,
        measurement_record_ids=list(sources.measurement_record_ids),
        lab_record_ids=list(sources.lab_record_ids),
        skin_record_ids=list(sources.skin_record_ids),
        wound_record_ids=list(sources.wound_record_ids),
        manual_note=sources.manual_note.strip() if sources.manual_note and sources.manual_note.strip() else None,
    )


@router.post(
    "/evidence/preview",
    response_model=SoapEvidencePreviewResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("soap_evidence_preview", per_minute=20, per_hour=100)),
    ],
)
async def preview_soap_evidence(
    req: SoapSourcesRequest,
    authenticated_user: str = Depends(get_current_user_id),
    use_case: CollectSoapEvidenceUseCase = Depends(get_collect_soap_evidence_use_case),
):
    try:
        bundle, _ = await use_case.execute(_to_sources_input(authenticated_user, req))
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from None
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Data klinis belum dapat dimuat.") from None

    return SoapEvidencePreviewResponse(
        profile=bundle.profile,
        items=[
            EvidenceItemResponse(
                source_type=item.source_type,
                source_id=item.source_id,
                captured_at=item.captured_at,
                title=item.title,
                facts=item.facts,
                quality=item.quality,
                missing=item.missing,
            )
            for item in bundle.items
        ],
        completeness=bundle.completeness,
    )


@router.post(
    "/save",
    response_model=SoapPreviewResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("soap_save_ai", per_minute=6, per_hour=30)),
    ],
)
async def save_to_soap(
    req: SoapSaveRequest,
    authenticated_user: str = Depends(get_current_user_id),
    use_case: SaveToSoapUseCase = Depends(get_save_to_soap_use_case),
):
    try:
        result = await use_case.execute(
            SaveToSoapInput(
                user_id=authenticated_user,
                mode=req.mode,
                target_record_id=req.target_record_id,
                sources=_to_sources_input(authenticated_user, req.sources),
            )
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from None
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Dokumen SOAP belum berhasil disimpan. Coba lagi.") from None

    return _soap_record_response(result.record)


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
