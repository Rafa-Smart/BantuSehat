import hmac
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field

from app.application.use_cases.manage_web_notifications import ManageWebNotificationsUseCase
from app.application.use_cases.dispatch_consultation_notifications import DispatchConsultationNotificationsUseCase
from app.application.use_cases.telegram.telegram_reminder_dispatch import (
    DEFAULT_DISPATCH_WINDOW_MINUTES,
    MAX_DISPATCH_WINDOW_MINUTES,
)
from app.core.config import get_settings
from app.presentation.dependencies import get_manage_web_notifications_use_case, get_consultation_notification_dispatcher
from app.presentation.patient_security import get_current_user_id
from app.presentation.rate_limiting import patient_rate_limit


router = APIRouter(prefix="/notifications", tags=["Notification Preferences & Web Push"])


class WebPushSubscriptionRequest(BaseModel):
    endpoint: str = Field(max_length=2048)
    p256dh: str = Field(max_length=512)
    auth: str = Field(max_length=512)


class NotificationPreferencesRequest(BaseModel):
    web_enabled: Optional[bool] = None
    native_enabled: Optional[bool] = None


@router.get("/status")
async def notification_status(
    user_id: str = Depends(get_current_user_id),
    use_case: ManageWebNotificationsUseCase = Depends(get_manage_web_notifications_use_case),
):
    return await use_case.status(user_id)


@router.post("/web-subscription", dependencies=[Depends(patient_rate_limit("web_push_subscribe", per_minute=10, per_hour=40))])
async def add_web_subscription(
    payload: WebPushSubscriptionRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageWebNotificationsUseCase = Depends(get_manage_web_notifications_use_case),
):
    try:
        return await use_case.subscribe(user_id, payload.endpoint, payload.p256dh, payload.auth)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from None
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None


@router.post("/web-test", dependencies=[Depends(patient_rate_limit("web_push_test", per_minute=5, per_hour=20))])
async def send_web_push_test(
    user_id: str = Depends(get_current_user_id),
    use_case: ManageWebNotificationsUseCase = Depends(get_manage_web_notifications_use_case),
):
    try:
        return await use_case.send_test(user_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from None
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None


@router.delete("/web-subscription")
async def remove_web_subscription(
    payload: WebPushSubscriptionRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageWebNotificationsUseCase = Depends(get_manage_web_notifications_use_case),
):
    return await use_case.unsubscribe(user_id, payload.endpoint)


@router.put("/preferences")
async def set_notification_preferences(
    payload: NotificationPreferencesRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageWebNotificationsUseCase = Depends(get_manage_web_notifications_use_case),
):
    return await use_case.set_preferences(user_id, payload.web_enabled, payload.native_enabled)


@router.post("/dispatch-due")
async def dispatch_web_notifications(
    window_minutes: int = DEFAULT_DISPATCH_WINDOW_MINUTES,
    x_cron_secret: Optional[str] = Header(default=None, alias="X-Cron-Secret"),
    use_case: ManageWebNotificationsUseCase = Depends(get_manage_web_notifications_use_case),
):
    expected = (get_settings().TELEGRAM_DISPATCH_SECRET or "").strip()
    if not expected or not x_cron_secret or not hmac.compare_digest(expected, x_cron_secret.strip()):
        raise HTTPException(status_code=403, detail="Cron secret tidak valid.")
    return await use_case.dispatch_due(window_minutes=max(1, min(window_minutes, MAX_DISPATCH_WINDOW_MINUTES)))


@router.post("/consultations/dispatch-due")
async def dispatch_consultation_notifications(
    window_minutes: int = 5,
    x_cron_secret: Optional[str] = Header(default=None, alias="X-Cron-Secret"),
    use_case: DispatchConsultationNotificationsUseCase = Depends(get_consultation_notification_dispatcher),
):
    expected = (get_settings().TELEGRAM_DISPATCH_SECRET or "").strip()
    if not expected or not x_cron_secret or not hmac.compare_digest(expected, x_cron_secret.strip()):
        raise HTTPException(status_code=403, detail="Cron secret tidak valid.")
    return await use_case.dispatch_due(window_minutes=max(1, min(window_minutes, 15)))
