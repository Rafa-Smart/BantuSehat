from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Response

from app.application.use_cases.share_soap_record import ShareSoapRecordUseCase
from app.core.config import get_settings
from app.core.errors import ThirdPartyServiceError
from app.domain.services.share_expiry import is_share_expired
from app.presentation.api.v1.routers.soap.mappers import _soap_record_response
from app.presentation.api.v1.routers.soap.scan_media import attach_scan_images
from app.presentation.api.v1.schemas.soap_schemas import SoapPreviewResponse, SoapShareOptionsRequest
from app.presentation.dependencies import get_soap_share_use_case
from app.presentation.patient_security import get_current_user_id

router = APIRouter()


@router.post("/history/{record_id}/share")
async def share_soap_record(
    record_id: str,
    payload: Optional[SoapShareOptionsRequest] = None,
    user_id: str = Depends(get_current_user_id),
    use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case),
):
    try:
        opts = payload.model_dump(exclude_none=True) if payload is not None else None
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
        active = bool(share) and not is_share_expired(share)
        return {"active": active, "created_at": share["created_at"] if share else None}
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
                           use_case: ShareSoapRecordUseCase = Depends(get_soap_share_use_case)) -> SoapPreviewResponse:
    response.headers.update({"Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer"})
    try:
        bundle = await use_case.view_bundle(token)
        payload = _soap_record_response(
            bundle["soap"],
            latest_medical_profile=bundle.get("latest_medical_profile"),
            share_options=bundle.get("share_options"),
        )
        return await attach_scan_images(payload, bundle["soap"].user_id, bundle.get("share_options"), bundle.get("shared_at"))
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
