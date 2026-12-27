from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field

from app.application.use_cases.share_soap_bundle import ShareSoapBundleUseCase
from app.core.config import get_settings
from app.core.errors import ThirdPartyServiceError
from app.presentation.api.v1.routers.soap.mappers import _soap_record_response
from app.presentation.api.v1.routers.soap.scan_media import attach_scan_images
from app.presentation.api.v1.schemas.soap_schemas import SoapShareOptionsRequest
from app.presentation.dependencies import get_soap_share_bundle_use_case
from app.presentation.patient_security import get_current_user_id

router = APIRouter()


class ShareBundleRequest(BaseModel):
    record_ids: list[str] = Field(min_length=1, max_length=50)
    share_options: Optional[SoapShareOptionsRequest] = None


@router.post("/share-bundles")
async def create_share_bundle(
    payload: ShareBundleRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ShareSoapBundleUseCase = Depends(get_soap_share_bundle_use_case),
):
    options = payload.share_options.model_dump(exclude_none=True) if payload.share_options else None
    try:
        token, bundle = await use_case.create(payload.record_ids, user_id, share_options=options)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from None
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "Tautan SOAP belum dapat dibuat.") from None
    return {
        "bundle_id": bundle["id"],
        "url": f"{get_settings().PUBLIC_WEB_URL.rstrip('/')}/soap/share#bundle={token}",
        "record_count": len(bundle["record_ids"]),
        "created_at": bundle["created_at"],
        "share_options": bundle.get("share_options"),
    }


@router.get("/share-bundles/{token}")
async def view_share_bundle(
    token: str,
    response: Response,
    use_case: ShareSoapBundleUseCase = Depends(get_soap_share_bundle_use_case),
):
    response.headers.update({"Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer"})
    try:
        view = await use_case.view(token)
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "SOAP belum dapat dibuka.") from None
    return {
        "records": [
            await attach_scan_images(
                _soap_record_response(
                    record,
                    latest_medical_profile=view["latest_medical_profile"],
                    share_options=view["share_options"],
                ),
                record.user_id, view["share_options"], view.get("shared_at"),
            )
            for record in view["records"]
        ],
        "share_options": view["share_options"],
    }


@router.delete("/share-bundles/{bundle_id}", status_code=204)
async def revoke_share_bundle(
    bundle_id: str,
    user_id: str = Depends(get_current_user_id),
    use_case: ShareSoapBundleUseCase = Depends(get_soap_share_bundle_use_case),
):
    try:
        await use_case.revoke(bundle_id, user_id)
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "Tautan SOAP belum dapat dicabut.") from None


@router.post("/share-bundles/{token}/save")
async def save_share_bundle(
    token: str,
    user_id: str = Depends(get_current_user_id),
    use_case: ShareSoapBundleUseCase = Depends(get_soap_share_bundle_use_case),
):
    try:
        copies = await use_case.save_all(token, user_id)
    except PermissionError as exc:
        raise HTTPException(403, str(exc)) from None
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(503, "SOAP belum dapat disimpan.") from None
    return {"saved": len(copies), "copy_ids": [copy["id"] for copy in copies]}
