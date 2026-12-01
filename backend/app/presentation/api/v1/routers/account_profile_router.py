from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, StrictStr

from app.application.use_cases.manage_account_label import ManageAccountLabelUseCase
from app.core.errors import ThirdPartyServiceError
from app.presentation.dependencies import get_manage_account_label_use_case
from app.presentation.patient_security import get_current_user_id

router = APIRouter(prefix="/profile", tags=["Patient Profile"])


class AccountLabelRequest(BaseModel):
    account_label: StrictStr = Field(max_length=128)


class AccountLabelResponse(BaseModel):
    account_label: str


@router.get("/account-label", response_model=AccountLabelResponse)
async def get_account_label(
    user_id: str = Depends(get_current_user_id),
    use_case: ManageAccountLabelUseCase = Depends(get_manage_account_label_use_case),
):
    try:
        return AccountLabelResponse(account_label=await use_case.get(user_id))
    except ThirdPartyServiceError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc


@router.put("/account-label", response_model=AccountLabelResponse)
async def set_account_label(
    payload: AccountLabelRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageAccountLabelUseCase = Depends(get_manage_account_label_use_case),
):
    try:
        label = await use_case.set(user_id, payload.account_label)
        return AccountLabelResponse(account_label=label)
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from exc
    except ThirdPartyServiceError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc
