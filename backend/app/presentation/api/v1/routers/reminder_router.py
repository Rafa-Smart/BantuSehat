from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.errors import ThirdPartyServiceError
from app.presentation.patient_security import get_current_user_id
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.dependencies import get_sync_patient_reminders_use_case
from app.application.use_cases.sync_patient_reminders import SyncPatientRemindersUseCase
from app.presentation.api.v1.schemas.reminder_schemas import (
    ReminderSyncBatchRequest,
    ReminderSyncResponse,
    ReminderItemSchema,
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
