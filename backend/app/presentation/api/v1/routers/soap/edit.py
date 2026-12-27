"""Edit isi catatan SOAP dan susun ulang kesimpulan oleh pemiliknya."""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.application.use_cases.edit_soap_record import EditSoapRecordUseCase, SoapSectionEdits
from app.core.errors import ThirdPartyServiceError
from app.presentation.api.v1.routers.soap.mappers import _soap_record_response
from app.presentation.api.v1.routers.soap.patient_identity import attach_owner_view
from app.presentation.api.v1.schemas.soap_schemas import SoapPreviewResponse
from app.presentation.dependencies import get_edit_soap_record_use_case
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.patient_security import get_current_user_id
from app.presentation.rate_limiting import patient_rate_limit

router = APIRouter(dependencies=[Depends(require_patient_consent)])


class QaItem(BaseModel):
    question: str = Field(max_length=400)
    answer: str = Field(default="", max_length=400)


class SoapSectionsRequest(BaseModel):
    chief_complaint: Optional[str] = Field(default=None, max_length=4000)
    history_of_present_illness: Optional[str] = Field(default=None, max_length=4000)
    qa: Optional[List[QaItem]] = Field(default=None, max_length=60)
    objective_notes: Optional[str] = Field(default=None, max_length=4000)
    objective_structured: Optional[List[Dict[str, Any]]] = Field(default=None, max_length=60)
    clinical_summary: Optional[str] = Field(default=None, max_length=4000)
    plan_lines: Optional[List[str]] = Field(default=None, max_length=60)
    doctor_instructions: Optional[str] = Field(default=None, max_length=4000)


def _http_error(exc: Exception) -> HTTPException:
    if isinstance(exc, LookupError):
        return HTTPException(status.HTTP_404_NOT_FOUND, str(exc))
    if isinstance(exc, PermissionError):
        return HTTPException(status.HTTP_403_FORBIDDEN, str(exc))
    if isinstance(exc, ValueError):
        return HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))
    return HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Catatan belum berhasil diperbarui. Coba lagi.")


_MAPPED = (LookupError, PermissionError, ValueError, ThirdPartyServiceError)


@router.patch("/records/{record_id}/sections", response_model=SoapPreviewResponse)
async def edit_soap_sections(
    record_id: str,
    payload: SoapSectionsRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: EditSoapRecordUseCase = Depends(get_edit_soap_record_use_case),
) -> SoapPreviewResponse:
    edits = SoapSectionEdits(
        chief_complaint=payload.chief_complaint,
        history_of_present_illness=payload.history_of_present_illness,
        qa=[item.model_dump() for item in payload.qa] if payload.qa is not None else None,
        objective_notes=payload.objective_notes,
        objective_structured=payload.objective_structured,
        clinical_summary=payload.clinical_summary,
        plan_lines=payload.plan_lines,
        doctor_instructions=payload.doctor_instructions,
    )
    try:
        record = await use_case.update_sections(user_id, record_id, edits)
    except _MAPPED as exc:
        raise _http_error(exc) from None
    return await attach_owner_view(_soap_record_response(record), record.user_id)


@router.post(
    "/records/{record_id}/regenerate-assessment",
    response_model=SoapPreviewResponse,
    dependencies=[Depends(patient_rate_limit("soap_save_ai", per_minute=6, per_hour=30))],
)
async def regenerate_soap_assessment(
    record_id: str,
    user_id: str = Depends(get_current_user_id),
    use_case: EditSoapRecordUseCase = Depends(get_edit_soap_record_use_case),
) -> SoapPreviewResponse:
    try:
        record = await use_case.regenerate_assessment(user_id, record_id)
    except _MAPPED as exc:
        raise _http_error(exc) from None
    return await attach_owner_view(_soap_record_response(record), record.user_id)
