from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.application.use_cases.share_soap_record import ShareSoapRecordUseCase
from app.core.errors import ThirdPartyServiceError
from app.presentation.api.v1.routers.soap.mappers import _soap_record_response
from app.presentation.api.v1.routers.soap.scan_media import attach_scan_images
from app.presentation.dependencies import get_soap_share_use_case
from app.presentation.patient_security import get_current_user_id

router = APIRouter()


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
    return {"records": [await attach_scan_images(_soap_record_response(record), record.user_id) for record in records]}


@router.get("/session/{appointment_id}/history")
async def get_session_soap_history(appointment_id: str, user_id: str = Depends(get_current_user_id),
                                   use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)):
    """Riwayat SOAP yang dikirim pasien di konsultasi ini (dokter atau pasien pemilik), format sama dengan halaman SOAP."""
    try:
        items = await use_case.consultation_history(appointment_id, user_id)
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "Riwayat SOAP konsultasi belum dapat dimuat.") from None
    records = []
    for record, sent_at, identity in items:
        payload = await attach_scan_images(_soap_record_response(record), record.user_id)
        data = payload.model_dump(mode="json")
        name = (identity or {}).get("full_name")
        if name:
            data["patient_name"] = name
        records.append({**data, "sent_at": sent_at, "latest_medical_profile": identity})
    return {"records": records}


@router.delete("/session/{appointment_id}/{record_id}")
async def unsend_session_soap(appointment_id: str, record_id: str,
                              user_id: str = Depends(get_current_user_id),
                              use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)):
    """Pasien menarik SOAP yang pernah dikirim ke konsultasi ini (untuk mengganti dengan yang lain)."""
    try:
        await use_case.unsend_private(appointment_id, record_id, user_id)
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "SOAP sesi belum dapat ditarik.") from None
    return {"removed": True}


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
