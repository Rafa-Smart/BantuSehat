"""Hapus catatan SOAP milik pasien: satu rekam, atau satu grup (rekam di dalamnya tetap ada)."""

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.application.use_cases.manage_soap_groups import ManageSoapGroupsUseCase
from app.core.errors import ThirdPartyServiceError
from app.presentation.dependencies import get_manage_soap_groups_use_case
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.patient_security import get_current_user_id

router = APIRouter(prefix="/notes", tags=["Catatan SOAP"], dependencies=[Depends(require_patient_consent)])


def _http_error(exc: Exception) -> HTTPException:
    if isinstance(exc, LookupError):
        return HTTPException(status.HTTP_404_NOT_FOUND, str(exc))
    return HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Catatan SOAP sementara tidak tersedia.")


@router.delete("/soap/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_soap_record(
    record_id: str,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageSoapGroupsUseCase = Depends(get_manage_soap_groups_use_case),
):
    try:
        await use_case.delete_record(user_id, record_id)
    except (LookupError, ThirdPartyServiceError) as exc:
        raise _http_error(exc) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/soap-groups/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_soap_group(
    group_id: str,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageSoapGroupsUseCase = Depends(get_manage_soap_groups_use_case),
):
    try:
        await use_case.delete_group(user_id, group_id)
    except (LookupError, ThirdPartyServiceError) as exc:
        raise _http_error(exc) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)
