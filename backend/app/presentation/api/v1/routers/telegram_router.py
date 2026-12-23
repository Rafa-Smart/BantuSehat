import hmac
from typing import Literal, Optional, Any
from fastapi import APIRouter, Body, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field

from app.application.use_cases.manage_telegram_notifications import (
    ManageTelegramNotificationsUseCase,
)
from app.application.use_cases.telegram.telegram_reminder_dispatch import (
    DEFAULT_DISPATCH_WINDOW_MINUTES,
    MAX_DISPATCH_WINDOW_MINUTES,
)
from app.core.config import get_settings
from app.presentation.dependencies import get_telegram_notifications_use_case
from app.presentation.cron_auth import require_cron_secret
from app.presentation.patient_security import get_current_user_id
from app.presentation.rate_limiting import patient_rate_limit

router = APIRouter(prefix="/telegram", tags=["Telegram Reminder Notifications"])


class UpdatePhoneRequest(BaseModel):
    phone_number: str = Field(min_length=8, max_length=24)
    timezone: Optional[str] = Field(default="Asia/Jakarta", max_length=40)


class TelegramWidgetAuthRequest(BaseModel):
    id: int = Field(gt=0)
    first_name: Optional[str] = Field(default=None, max_length=128)
    last_name: Optional[str] = Field(default=None, max_length=128)
    username: Optional[str] = Field(default=None, max_length=128)
    photo_url: Optional[str] = Field(default=None, max_length=512)
    auth_date: int = Field(gt=0)
    hash: str = Field(min_length=32, max_length=128)


class TelegramPreferencesRequest(BaseModel):
    enabled: bool


@router.get("/status")
async def get_telegram_status(
    user_id: str = Depends(get_current_user_id),
    use_case: ManageTelegramNotificationsUseCase = Depends(get_telegram_notifications_use_case),
):
    return await use_case.get_status(user_id)


@router.put(
    "/phone",
    dependencies=[Depends(patient_rate_limit("telegram_phone", per_minute=15, per_hour=60))],
)
async def update_telegram_phone(
    payload: UpdatePhoneRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageTelegramNotificationsUseCase = Depends(get_telegram_notifications_use_case),
):
    try:
        return await use_case.update_phone(
            user_id=user_id,
            phone_number=payload.phone_number,
            user_timezone=payload.timezone,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from None


@router.post(
    "/link",
    dependencies=[Depends(patient_rate_limit("telegram_link", per_minute=10, per_hour=30))],
)
async def link_telegram_account(
    payload: TelegramWidgetAuthRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageTelegramNotificationsUseCase = Depends(get_telegram_notifications_use_case),
):
    try:
        return await use_case.link_telegram(
            user_id=user_id,
            widget_payload=payload.model_dump(exclude_none=True),
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from None
    except PermissionError as exc:
        # The app session was already validated by get_current_user_id above.
        # This failure is the Telegram widget signature, not user authentication.
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from None
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from None


@router.post(
    "/link-token",
    dependencies=[Depends(patient_rate_limit("telegram_link", per_minute=5, per_hour=20))],
)
async def create_telegram_link_token(
    user_id: str = Depends(get_current_user_id),
    use_case: ManageTelegramNotificationsUseCase = Depends(get_telegram_notifications_use_case),
):
    try:
        return await use_case.create_link_token(user_id)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from None


@router.put("/preferences")
@router.patch("/preferences")
async def update_telegram_preferences(
    payload: TelegramPreferencesRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageTelegramNotificationsUseCase = Depends(get_telegram_notifications_use_case),
):
    try:
        return await use_case.set_notifications_enabled(user_id=user_id, enabled=payload.enabled)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from None


@router.delete("/link")
async def unlink_telegram_account(
    user_id: str = Depends(get_current_user_id),
    use_case: ManageTelegramNotificationsUseCase = Depends(get_telegram_notifications_use_case),
):
    return await use_case.unlink_telegram(user_id=user_id)


class TelegramTestRequest(BaseModel):
    category: Literal["medication", "community", "engagement", "all"] = "all"


@router.post(
    "/test",
    dependencies=[Depends(patient_rate_limit("telegram_test", per_minute=3, per_hour=15))],
)
async def send_telegram_test(
    payload: Optional[TelegramTestRequest] = Body(default=None),
    user_id: str = Depends(get_current_user_id),
    use_case: ManageTelegramNotificationsUseCase = Depends(get_telegram_notifications_use_case),
):
    try:
        return await use_case.send_test_notification(
            user_id=user_id,
            category=payload.category if payload else "all",
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from None
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from None


@router.post("/dispatch-due")
async def dispatch_due_telegram_reminders(
    window_minutes: int = DEFAULT_DISPATCH_WINDOW_MINUTES,
    x_cron_secret: Optional[str] = Header(default=None, alias="X-Cron-Secret"),
    use_case: ManageTelegramNotificationsUseCase = Depends(get_telegram_notifications_use_case),
):
    """Endpoint cron terproteksi secret header untuk mengirim pengingat obat/luka yang jatuh tempo."""
    require_cron_secret(x_cron_secret, get_settings().TELEGRAM_DISPATCH_SECRET)
    bounded_window = max(1, min(int(window_minutes), MAX_DISPATCH_WINDOW_MINUTES))
    return await use_case.dispatch_due_reminders(window_minutes=bounded_window)


async def _handle_start_command(
    message: dict, use_case: ManageTelegramNotificationsUseCase
) -> Optional[dict]:
    """Kembalikan hasil bila pesan adalah /start sos_<..> atau /start link_<..>; selain itu None."""
    text = str(message.get("text") or "").strip()
    chat_id = (message.get("chat") or {}).get("id")
    if not text.startswith("/start") or not isinstance(chat_id, int) or isinstance(chat_id, bool):
        return None
    start_arg = text.split(None, 1)[1].strip() if " " in text else ""
    sender = message.get("from") or {}
    if start_arg.startswith("sos_"):
        from app.presentation.dependencies import get_manage_emergency_sos_use_case

        return await get_manage_emergency_sos_use_case().bind_invite_start_command(
            start_arg=start_arg, chat_id=chat_id, username=sender.get("username")
        )
    if start_arg.startswith("link_"):
        return await use_case.bind_link_start_command(
            start_arg, chat_id, sender.get("username"), sender.get("first_name")
        )
    return None


@router.post("/webhook")
async def telegram_webhook(
    payload: dict[str, Any],
    x_telegram_bot_api_secret_token: Optional[str] = Header(
        default=None, alias="X-Telegram-Bot-Api-Secret-Token"
    ),
    use_case: ManageTelegramNotificationsUseCase = Depends(get_telegram_notifications_use_case),
):
    expected = (get_settings().TELEGRAM_WEBHOOK_SECRET_TOKEN or "").strip()
    if not expected or not x_telegram_bot_api_secret_token or not hmac.compare_digest(
        expected, x_telegram_bot_api_secret_token
    ):
        raise HTTPException(status_code=403, detail="Telegram webhook secret tidak valid.")

    message = payload.get("message")
    if isinstance(message, dict):
        handled = await _handle_start_command(message, use_case)
        if handled is not None:
            return handled
        contact = message.get("contact")
        if isinstance(contact, dict):
            chat_id = (message.get("chat") or {}).get("id")
            sender_id = (message.get("from") or {}).get("id")
            if isinstance(chat_id, int) and not isinstance(chat_id, bool):
                return await use_case.verify_shared_contact(chat_id, sender_id, contact)

    if "callback_query" not in payload:
        return {"ok": True, "ignored": True}
    return await use_case.handle_dose_callback(payload)
