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
    saved: set[str] = set()
    try:
        if await use_case.shares.doctor_role(user_id) in ("doctor", "doctor_applicant"):
            saved = await use_case.saved_record_ids(user_id)
    except ThirdPartyServiceError:
        saved = set()
    records = [await _history_item(record, sent_at, identity, saved) for record, sent_at, identity in items]
    return {"records": records}


async def _history_item(record, sent_at, identity, saved: set[str], appointment_id: str | None = None) -> dict:
    payload = await attach_scan_images(_soap_record_response(record), record.user_id)
    data = payload.model_dump(mode="json")
    name = (identity or {}).get("full_name")
    if name:
        data["patient_name"] = name
    extra = {"appointment_id": appointment_id} if appointment_id else {}
    return {**data, "sent_at": sent_at, "latest_medical_profile": identity, "saved": record.id in saved, **extra}


@router.get("/session/{appointment_id}/patient-history")
async def get_patient_soap_history(appointment_id: str, user_id: str = Depends(get_current_user_id),
                                   use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)):
    """Dokter: semua SOAP yang pasien konsultasi ini pernah kirim ke dokter tersebut, di konsultasi mana pun."""
    try:
        items = await use_case.patient_history(appointment_id, user_id)
        saved = await use_case.saved_record_ids(user_id)
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "Riwayat SOAP pasien belum dapat dimuat.") from None
    return {"records": [await _history_item(r, sent, ident, saved, appt) for r, sent, ident, appt in items]}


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
