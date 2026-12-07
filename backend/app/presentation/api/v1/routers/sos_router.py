"""Thin API router for Emergency SOS configuration, phone validation, and Telegram alert dispatch."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.application.use_cases.manage_emergency_sos import ManageEmergencySosUseCase
from app.core.errors import ThirdPartyServiceError, ValidationException
from app.presentation.dependencies import get_manage_emergency_sos_use_case
from app.presentation.patient_security import get_current_user_id
from app.presentation.rate_limiting import patient_rate_limit

router = APIRouter(prefix="/sos", tags=["Emergency SOS"])


class EmergencyContactPayload(BaseModel):
    id: Optional[str] = None
    name: str = Field(..., min_length=1, max_length=120)
    phone: str = Field(..., min_length=6, max_length=32)
    relation: Optional[str] = Field(default=None, max_length=60)
    is_active: bool = True
    invite_token: Optional[str] = Field(default=None, max_length=64)


class EmergencySosSettingsPayload(BaseModel):
    message_template: Optional[str] = Field(default=None, max_length=800)
    include_location: bool = True
    countdown_seconds: int = Field(default=7, ge=5, le=10)


class UpsertSosConfigRequest(BaseModel):
    emergency_contacts: list[EmergencyContactPayload] = Field(default_factory=list, max_length=10)
    sos_settings: Optional[EmergencySosSettingsPayload] = None


class ValidatePhoneRequest(BaseModel):
    phone: str = Field(..., min_length=6, max_length=32)


class TriggerSosRequest(BaseModel):
    trigger_source: str = Field(default="manual_sos", max_length=32)
    custom_message: Optional[str] = Field(default=None, max_length=800)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    accuracy_meters: Optional[float] = Field(default=None, ge=0)


def _translate_sos_error(exc: Exception) -> HTTPException:
    if isinstance(exc, ValidationException):
        return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc))
    if isinstance(exc, ThirdPartyServiceError):
        return HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Terjadi kesalahan pada layanan SOS.")


@router.get("/config")
async def get_sos_config(
    user_id: str = Depends(get_current_user_id),
    use_case: ManageEmergencySosUseCase = Depends(get_manage_emergency_sos_use_case),
):
    try:
        return await use_case.get_sos_config(user_id)
    except (ValidationException, ThirdPartyServiceError) as exc:
        raise _translate_sos_error(exc) from exc


@router.put(
    "/config",
    dependencies=[Depends(patient_rate_limit("sos_config", per_minute=20, per_hour=120))],
)
async def upsert_sos_config(
    body: UpsertSosConfigRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageEmergencySosUseCase = Depends(get_manage_emergency_sos_use_case),
):
    try:
        return await use_case.upsert_contacts_and_settings(
            user_id=user_id,
            contacts_payload=[c.model_dump() for c in body.emergency_contacts],
            sos_settings_payload=body.sos_settings.model_dump() if body.sos_settings else None,
        )
    except (ValidationException, ThirdPartyServiceError) as exc:
        raise _translate_sos_error(exc) from exc


@router.post(
    "/validate-phone",
    dependencies=[Depends(patient_rate_limit("sos_validate_phone", per_minute=30, per_hour=200))],
)
async def validate_sos_phone(
    body: ValidatePhoneRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageEmergencySosUseCase = Depends(get_manage_emergency_sos_use_case),
):
    try:
        return await use_case.validate_phone_telegram(user_id=user_id, phone=body.phone)
    except (ValidationException, ThirdPartyServiceError) as exc:
        raise _translate_sos_error(exc) from exc


@router.post(
    "/trigger",
    dependencies=[Depends(patient_rate_limit("sos_trigger", per_minute=5, per_hour=30))],
)
async def trigger_sos_alert(
    body: TriggerSosRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageEmergencySosUseCase = Depends(get_manage_emergency_sos_use_case),
):
    try:
        return await use_case.trigger_sos_alert(
            user_id=user_id,
            trigger_source=body.trigger_source,
            custom_message=body.custom_message,
            latitude=body.latitude,
            longitude=body.longitude,
            accuracy_meters=body.accuracy_meters,
        )
    except (ValidationException, ThirdPartyServiceError) as exc:
        raise _translate_sos_error(exc) from exc
