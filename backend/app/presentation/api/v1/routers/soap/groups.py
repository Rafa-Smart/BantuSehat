"""Grup SOAP pasien: daftar, buat, ganti nama, dan pindahkan rekam antar grup."""

from dataclasses import asdict
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field

from app.application.use_cases.manage_soap_groups import ManageSoapGroupsUseCase
from app.core.errors import ThirdPartyServiceError
from app.presentation.dependencies import get_manage_soap_groups_use_case
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.patient_security import get_current_user_id

router = APIRouter(dependencies=[Depends(require_patient_consent)])


class GroupNameRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class RecordTitleRequest(BaseModel):
    title: str = Field(min_length=1, max_length=120)


class RecordGroupRequest(BaseModel):
    group_id: Optional[str] = Field(default=None, max_length=64)
    new_group_name: Optional[str] = Field(default=None, max_length=80)


def _http_error(exc: Exception) -> HTTPException:
    if isinstance(exc, LookupError):
        return HTTPException(status.HTTP_404_NOT_FOUND, str(exc))
    if isinstance(exc, ValueError):
        return HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))
    return HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Grup SOAP sementara tidak tersedia.")


_MAPPED_ERRORS = (LookupError, ValueError, ThirdPartyServiceError)


@router.get("/groups")
async def list_soap_groups(
    user_id: str = Depends(get_current_user_id),
    use_case: ManageSoapGroupsUseCase = Depends(get_manage_soap_groups_use_case),
):
    try:
        view = await use_case.list_groups(user_id)
    except _MAPPED_ERRORS as exc:
        raise _http_error(exc) from None
    return {
        "groups": [asdict(group) for group in view.groups],
        "ungrouped": [asdict(record) for record in view.ungrouped],
    }


@router.post("/groups", status_code=status.HTTP_201_CREATED)
async def create_soap_group(
    payload: GroupNameRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageSoapGroupsUseCase = Depends(get_manage_soap_groups_use_case),
):
    try:
        return await use_case.create_group(user_id, payload.name)
    except _MAPPED_ERRORS as exc:
        raise _http_error(exc) from None


@router.patch("/groups/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
async def rename_soap_group(
    group_id: str,
    payload: GroupNameRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageSoapGroupsUseCase = Depends(get_manage_soap_groups_use_case),
):
    try:
        await use_case.rename_group(user_id, group_id, payload.name)
    except _MAPPED_ERRORS as exc:
        raise _http_error(exc) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch("/records/{record_id}/title", status_code=status.HTTP_204_NO_CONTENT)
async def rename_soap_record(
    record_id: str,
    payload: RecordTitleRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageSoapGroupsUseCase = Depends(get_manage_soap_groups_use_case),
):
    try:
        await use_case.rename_record(user_id, record_id, payload.title)
    except _MAPPED_ERRORS as exc:
        raise _http_error(exc) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/records/{record_id}/group")
async def move_soap_record(
    record_id: str,
    payload: RecordGroupRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageSoapGroupsUseCase = Depends(get_manage_soap_groups_use_case),
):
    try:
        group_id = await use_case.assign_record(user_id, record_id, payload.group_id, payload.new_group_name)
    except _MAPPED_ERRORS as exc:
        raise _http_error(exc) from None
    return {"group_id": group_id}
