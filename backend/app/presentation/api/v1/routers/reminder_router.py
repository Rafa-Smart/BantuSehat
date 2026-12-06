from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.errors import ThirdPartyServiceError
from app.presentation.patient_security import get_current_user_id
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.dependencies import get_sync_patient_reminders_use_case
from app.presentation.dependencies import get_manage_dose_state_use_case
from app.application.use_cases.manage_dose_state import ManageDoseStateUseCase
from app.application.use_cases.sync_patient_reminders import SyncPatientRemindersUseCase
from app.presentation.api.v1.schemas.reminder_schemas import (
    ReminderSyncBatchRequest,
    ReminderSyncResponse,
    ReminderItemSchema,
    DoseStateRequest,
)

router = APIRouter(prefix="/reminders", tags=["Android Medication & Wound Care Reminders"])

@router.post(
    "/sync",
    response_model=ReminderSyncResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("reminder_sync", per_minute=30, per_hour=200)),
    ],
)
async def sync_reminders(
    payload: ReminderSyncBatchRequest,
    authenticated_user: str = Depends(get_current_user_id),
    use_case: SyncPatientRemindersUseCase = Depends(get_sync_patient_reminders_use_case),
):
    """Sinkronisasi batch jadwal pengingat dan log kepatuhan (offline-first sync)."""
    try:
        return await use_case.execute(patient_id=authenticated_user, request=payload)
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Sinkronisasi pengingat belum berhasil. Coba lagi nanti.") from None

@router.get("/doses", dependencies=[Depends(require_patient_consent)])
async def list_dose_states(
    authenticated_user: str = Depends(get_current_user_id),
    use_case: ManageDoseStateUseCase = Depends(get_manage_dose_state_use_case),
):
    try:
        return {"dose_states": await use_case.list_states(authenticated_user)}
    except Exception:
        raise HTTPException(status_code=503, detail="Status dosis belum dapat dimuat.") from None

@router.post("/doses/confirm", dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("dose_confirm", per_minute=20, per_hour=100))])
async def confirm_dose(
    payload: DoseStateRequest,
    authenticated_user: str = Depends(get_current_user_id),
    use_case: ManageDoseStateUseCase = Depends(get_manage_dose_state_use_case),
):
    try:
        return await use_case.set_state(
            patient_id=authenticated_user, reminder_id=str(payload.reminder_id),
            scheduled_date=payload.scheduled_date, scheduled_time=payload.scheduled_time,
            status="taken", source="web", taken_at=payload.taken_at,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Status dosis belum dapat disimpan.") from None

@router.post("/doses/correct", dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("dose_correct", per_minute=10, per_hour=40))])
async def correct_dose(
    payload: DoseStateRequest,
    authenticated_user: str = Depends(get_current_user_id),
    use_case: ManageDoseStateUseCase = Depends(get_manage_dose_state_use_case),
):
    try:
        return await use_case.set_state(
            patient_id=authenticated_user, reminder_id=str(payload.reminder_id),
            scheduled_date=payload.scheduled_date, scheduled_time=payload.scheduled_time,
            status="pending", source="web", allow_correction=True,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Koreksi dosis belum dapat disimpan.") from None
