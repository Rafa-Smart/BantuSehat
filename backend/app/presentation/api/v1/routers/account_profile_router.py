from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field, StrictStr

from app.presentation.rate_limiting import patient_rate_limit
from app.application.use_cases.manage_account_label import ManageAccountLabelUseCase
from app.application.use_cases.manage_medical_profile import ManageMedicalProfileUseCase
from app.application.use_cases.suggest_medical_terms import SuggestMedicalTermsUseCase, SuggestionKind
from app.core.errors import ThirdPartyServiceError
from app.presentation.dependencies import (
    get_manage_account_label_use_case,
    get_manage_medical_profile_use_case,
    get_suggest_medical_terms_use_case,
)
from app.presentation.patient_security import get_current_user_id

router = APIRouter(prefix="/profile", tags=["Patient Profile"])


class AccountLabelRequest(BaseModel):
    account_label: StrictStr = Field(max_length=128)


class AccountLabelResponse(BaseModel):
    account_label: str


class MedicalProfileRequest(BaseModel):
    full_name: Optional[str] = Field(default="", max_length=120)
    birth_date: Optional[str] = Field(default=None, max_length=16)
    gender: Optional[str] = Field(default=None, max_length=16)
    address: Optional[str] = Field(default=None, max_length=300)
    phone: Optional[str] = Field(default=None, max_length=32)
    emergency_contact: Optional[str] = Field(default=None, max_length=160)
    allergies: List[str] = Field(default_factory=list, max_length=30)
    chronic_conditions: List[str] = Field(default_factory=list, max_length=30)
    regular_medications: List[str] = Field(default_factory=list, max_length=30)
    nik: Optional[str] = Field(default=None, max_length=20)


class MedicalProfileResponse(BaseModel):
    user_id: str
    full_name: str
    birth_date: Optional[str] = None
    age_years: Optional[int] = None
    gender: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    emergency_contact: Optional[str] = None
    allergies: List[str]
    chronic_conditions: List[str]
    regular_medications: List[str]
    nik: Optional[str] = None
    nik_masked: Optional[str] = None
    needs_onboarding: bool
    medical_profile_updated_at: Optional[str] = None
    medical_profile_prompted_at: Optional[str] = None


def _profile_to_response(prof) -> MedicalProfileResponse:
    return MedicalProfileResponse(
        user_id=prof.user_id,
        full_name=prof.full_name,
        birth_date=prof.birth_date,
        age_years=prof.age_years(),
        gender=prof.gender,
        address=prof.address,
        phone=prof.phone,
        emergency_contact=prof.emergency_contact,
        allergies=prof.allergies,
        chronic_conditions=prof.chronic_conditions,
        regular_medications=prof.regular_medications,
        nik=prof.nik,
        nik_masked=prof.masked_nik(),
        needs_onboarding=prof.needs_onboarding(),
        medical_profile_updated_at=prof.medical_profile_updated_at,
        medical_profile_prompted_at=prof.medical_profile_prompted_at,
    )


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


@router.get("/medical", response_model=MedicalProfileResponse)
async def get_medical_profile(
    user_id: str = Depends(get_current_user_id),
    use_case: ManageMedicalProfileUseCase = Depends(get_manage_medical_profile_use_case),
):
    try:
        return _profile_to_response(await use_case.get(user_id))
    except ThirdPartyServiceError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc


@router.put(
    "/medical",
    response_model=MedicalProfileResponse,
    dependencies=[Depends(patient_rate_limit("profile_write", per_minute=20, per_hour=100))],
)
async def update_medical_profile(
    payload: MedicalProfileRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageMedicalProfileUseCase = Depends(get_manage_medical_profile_use_case),
):
    try:
        return _profile_to_response(await use_case.update(user_id, payload.model_dump()))
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from exc
    except ThirdPartyServiceError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc


@router.post("/medical/skip", response_model=MedicalProfileResponse)
async def skip_medical_profile_onboarding(
    user_id: str = Depends(get_current_user_id),
    use_case: ManageMedicalProfileUseCase = Depends(get_manage_medical_profile_use_case),
):
    try:
        return _profile_to_response(await use_case.skip_onboarding(user_id))
    except ThirdPartyServiceError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc


class MedicalSuggestionsResponse(BaseModel):
    kind: SuggestionKind
    query: str
    items: List[str]


@router.get("/suggestions", response_model=MedicalSuggestionsResponse)
async def suggest_medical_terms(
    kind: SuggestionKind = Query(...),
    q: str = Query(default="", max_length=80),
    limit: int = Query(default=12, ge=1, le=25),
    _user_id: str = Depends(get_current_user_id),
    use_case: SuggestMedicalTermsUseCase = Depends(get_suggest_medical_terms_use_case),
):
    items = await use_case.suggest(kind=kind, query=q, limit=limit)
    return MedicalSuggestionsResponse(kind=kind, query=q, items=items)
