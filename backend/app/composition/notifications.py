"""Notification composition: doses, web push, Telegram, consultation dispatch, reminders and SOS."""

from functools import lru_cache

from app.application.use_cases.dispatch_consultation_notifications import DispatchConsultationNotificationsUseCase
from app.application.use_cases.manage_dose_state import ManageDoseStateUseCase
from app.application.use_cases.manage_telegram_notifications import (
    ManageTelegramNotificationsUseCase,
)
from app.application.use_cases.manage_web_notifications import ManageWebNotificationsUseCase
from app.application.use_cases.sync_patient_reminders import SyncPatientRemindersUseCase
from app.composition.core import (
    get_patient_profile_repository,
    get_supabase_client,
    get_telegram_profile_repository,
)
from app.core.config import get_settings
from app.infrastructure.database.supabase_dose_repository import SupabaseDoseRepository
from app.infrastructure.database.supabase_reminder_repository import SupabaseReminderRepository
from app.infrastructure.database.supabase_telegram_profile_repository import (
    SupabaseTelegramProfileRepository,
)
from app.infrastructure.database.supabase_telegram_link_token_store import (
    SupabaseTelegramLinkTokenStore,
)
from app.infrastructure.database.supabase_web_push_repository import SupabaseWebPushRepository
from app.infrastructure.notifications.telegram_bot_client import TelegramBotClient
from app.infrastructure.notifications.web_push_client import WebPushClient


def get_manage_dose_state_use_case() -> ManageDoseStateUseCase:
    return ManageDoseStateUseCase(SupabaseDoseRepository(get_supabase_client()))


def get_manage_web_notifications_use_case() -> ManageWebNotificationsUseCase:
    settings = get_settings()
    client = get_supabase_client()
    return ManageWebNotificationsUseCase(
        SupabaseWebPushRepository(client), SupabaseTelegramProfileRepository(client),
        SupabaseDoseRepository(client),
        WebPushClient(settings.WEB_PUSH_VAPID_PRIVATE_KEY, settings.WEB_PUSH_VAPID_SUBJECT),
        settings.WEB_PUSH_VAPID_PUBLIC_KEY,
    )


def get_consultation_notification_dispatcher() -> DispatchConsultationNotificationsUseCase:
    settings = get_settings()
    client = get_supabase_client()
    return DispatchConsultationNotificationsUseCase(
        client, SupabaseWebPushRepository(client),
        TelegramBotClient(settings.TELEGRAM_BOT_TOKEN),
        WebPushClient(settings.WEB_PUSH_VAPID_PRIVATE_KEY, settings.WEB_PUSH_VAPID_SUBJECT),
        public_web_url=settings.PUBLIC_WEB_URL,
    )


@lru_cache()
def get_reminder_repository() -> SupabaseReminderRepository:
    client = get_supabase_client()
    return SupabaseReminderRepository(client)


async def get_sync_patient_reminders_use_case() -> SyncPatientRemindersUseCase:
    reminder_repo = get_reminder_repository()
    return SyncPatientRemindersUseCase(
        reminder_repo=reminder_repo,
        dose_repo=SupabaseDoseRepository(get_supabase_client()),
    )


def get_telegram_notifications_use_case() -> ManageTelegramNotificationsUseCase:
    settings = get_settings()
    bot_token = getattr(settings, "TELEGRAM_BOT_TOKEN", "")
    bot_username = getattr(settings, "TELEGRAM_BOT_USERNAME", "BantuSehatBot")
    return ManageTelegramNotificationsUseCase(
        repo=get_telegram_profile_repository(),
        bot_client=TelegramBotClient(bot_token=bot_token),
        bot_token=bot_token,
        bot_username=bot_username,
        dose_repo=SupabaseDoseRepository(get_supabase_client()),
        public_web_url=settings.PUBLIC_WEB_URL,
        link_token_store=SupabaseTelegramLinkTokenStore(get_supabase_client()),
    )


def get_manage_emergency_sos_use_case():
    from app.application.use_cases.manage_emergency_sos import ManageEmergencySosUseCase

    settings = get_settings()
    bot_token = getattr(settings, "TELEGRAM_BOT_TOKEN", "")
    return ManageEmergencySosUseCase(
        _profile_repo=get_patient_profile_repository(),
        _telegram_client=TelegramBotClient(bot_token=bot_token),
    )
