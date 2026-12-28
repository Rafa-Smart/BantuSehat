import asyncio
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from zoneinfo import ZoneInfo
from app.domain.services.telegram_auth_verifier import (
    get_telegram_login_validation_error,
    normalize_indonesia_phone,
    normalize_timezone,
)
from app.application.ports.dose_repository import DoseRepository
from app.application.ports.telegram_bot_gateway import TelegramBotGateway
from app.application.ports.telegram_link_token_store import TelegramLinkTokenStore
from app.application.ports.telegram_profile_repository import TelegramProfileRepository
from app.application.use_cases.telegram import telegram_link_flow
from app.application.use_cases.telegram.telegram_contact_verification import verify_shared_contact
from app.application.use_cases.telegram.telegram_linking import (
    ensure_bot_identity,
    linked_profile_fields,
    raise_for_login_error,
    serialize_status,
)
from app.application.use_cases.telegram.telegram_messages import (
    build_community_text,
    build_engagement_text,
    build_test_text,
    build_welcome_text,
)
from app.application.use_cases.telegram.telegram_reminder_dispatch import (
    DEFAULT_DISPATCH_WINDOW_MINUTES,
    ReminderPhaseSender,
    due_phases,
    is_reminder_due_at,
    local_time,
)


# Jumlah pengguna yang diproses bersamaan saat mengirim pengingat jatuh tempo.
DISPATCH_CONCURRENCY = 8


class ManageTelegramNotificationsUseCase:
    """
    Fat Use Case: Mengelola nomor HP pasien, penautan Telegram Login Widget
    (data-request-access="write"), pesan tes, serta pengiriman terjadwal pengingat obat/luka.
    """

    def __init__(
        self,
        repo: TelegramProfileRepository,
        bot_client: TelegramBotGateway,
        bot_token: str,
        bot_username: str = "BantuSehatBot",
        dose_repo: Optional[DoseRepository] = None,
        *, public_web_url: str,
        link_token_store: Optional[TelegramLinkTokenStore] = None,
    ):
        self._repo = repo
        self._bot = bot_client
        self._bot_token = (bot_token or "").strip()
        self._bot_username = (bot_username or "BantuSehatBot").lstrip("@")
        self._dose_repo = dose_repo
        self._public_web_url = public_web_url
        self._link_tokens = link_token_store

    def _serialize_status(
        self,
        profile: Optional[Dict[str, Any]],
        bot_identity: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        return serialize_status(profile, bot_identity, self._bot_username, self._bot.is_configured)

    async def get_status(self, user_id: str) -> Dict[str, Any]:
        profile = await self._repo.get_profile(user_id)
        identity = await self._bot.get_identity() if self._bot.is_configured else None
        return self._serialize_status(profile, identity)

    async def update_phone(
        self, user_id: str, phone_number: str, user_timezone: Optional[str] = None
    ) -> Dict[str, Any]:
        normalized_phone = normalize_indonesia_phone(phone_number)
        tz = normalize_timezone(user_timezone)
        updated = await self._repo.update_profile(
            user_id,
            {
                "phone_number": normalized_phone,
                "timezone": tz,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            },
        )
        return self._serialize_status(updated)

    async def link_telegram(
        self,
        user_id: str,
        widget_payload: Dict[str, Any],
        *,
        now_ts: Optional[int] = None,
    ) -> Dict[str, Any]:
        if not self._bot_token:
            raise RuntimeError("TELEGRAM_BOT_TOKEN belum dikonfigurasi di server.")

        identity = await self._bot.get_identity()
        ensure_bot_identity(identity, self._bot_username)
        validation_error = get_telegram_login_validation_error(
            widget_payload, self._bot_token, now_ts=now_ts
        )
        raise_for_login_error(validation_error, self._bot_username)

        chat_id = int(widget_payload["id"])
        username = widget_payload.get("username")
        first_name = widget_payload.get("first_name")
        now_iso = datetime.now(timezone.utc).isoformat()

        updated = await self._repo.update_profile(
            user_id, linked_profile_fields(chat_id, username, first_name, now_iso)
        )

        welcome_text = build_welcome_text(first_name, username, self._bot_username)
        welcome_res = await self._bot.send_message(chat_id=chat_id, text=welcome_text)

        result = self._serialize_status(updated)
        result["welcome_sent"] = bool(welcome_res.get("ok"))
        if not welcome_res.get("ok"):
            result["welcome_error"] = welcome_res.get("error")
        return result

    async def create_link_token(self, user_id: str) -> Dict[str, Any]:
        if self._link_tokens is None or not self._bot.is_configured:
            raise RuntimeError("Tautan Telegram belum tersedia di server.")
        return await telegram_link_flow.create_link_token(self._link_tokens, user_id, self._bot_username)

    async def bind_link_start_command(
        self, start_arg: str, chat_id: int, username: Optional[str], first_name: Optional[str]
    ) -> Dict[str, Any]:
        if self._link_tokens is None:
            return {"ok": False, "reason": "not_configured"}
        return await telegram_link_flow.bind_link_start_command(
            store=self._link_tokens, repo=self._repo, bot=self._bot, bot_username=self._bot_username,
            start_arg=start_arg, chat_id=chat_id, username=username, first_name=first_name,
        )

    async def verify_shared_contact(
        self, chat_id: int, sender_id: Optional[int], contact: Dict[str, Any]
    ) -> Dict[str, Any]:
        return await verify_shared_contact(
            repo=self._repo, bot=self._bot, chat_id=chat_id, sender_id=sender_id, contact=contact,
        )

    async def set_notifications_enabled(self, user_id: str, enabled: bool) -> Dict[str, Any]:
        profile = await self._repo.get_profile(user_id)
        if enabled and (not profile or profile.get("telegram_chat_id") is None):
            raise ValueError("Hubungkan akun Telegram terlebih dahulu sebelum mengaktifkan notifikasi.")
        updated = await self._repo.update_profile(
            user_id,
            {
                "telegram_notifications_enabled": bool(enabled),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            },
        )
        return self._serialize_status(updated)

    async def unlink_telegram(self, user_id: str) -> Dict[str, Any]:
        updated = await self._repo.update_profile(
            user_id,
            {
                "telegram_chat_id": None,
                "telegram_username": None,
                "telegram_first_name": None,
                "telegram_notifications_enabled": False,
                "telegram_linked_at": None,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            },
        )
        return self._serialize_status(updated)

    async def send_test_notification(
        self,
        user_id: str,
        category: str = "all",
    ) -> Dict[str, Any]:
        profile = await self._repo.get_profile(user_id)
        if not profile or profile.get("telegram_chat_id") is None:
            raise ValueError("Akun Telegram belum terhubung.")
        chat_id = int(profile["telegram_chat_id"])
        tz_name = profile.get("timezone") or "Asia/Jakarta"
        now_local = datetime.now(ZoneInfo(tz_name)).strftime("%H:%M")
        text = build_test_text(now_local, tz_name)
        res = await self._bot.send_message(chat_id=chat_id, text=text)
        if not res.get("ok"):
            raise RuntimeError(str(res.get("error") or "Gagal mengirim pesan tes ke Telegram."))
        return {"ok": True, "message_id": res.get("message_id")}

    async def _enabled_chat_id(self, user_id: str) -> Optional[int]:
        profile = await self._repo.get_profile(user_id)
        if (
            not profile
            or profile.get("telegram_chat_id") is None
            or not profile.get("telegram_notifications_enabled")
        ):
            return None
        return int(profile["telegram_chat_id"])

    async def send_community_notification(
        self,
        user_id: str,
        post_title: str,
        author_name: str = "Anggota Komunitas",
    ) -> Dict[str, Any]:
        chat_id = await self._enabled_chat_id(user_id)
        if chat_id is None:
            return {"ok": False, "skipped": True}
        text = build_community_text(author_name, post_title, self._public_web_url)
        return await self._bot.send_message(chat_id=chat_id, text=text)

    async def send_system_engagement_notification(
        self,
        user_id: str,
        headline: str,
        message: str,
    ) -> Dict[str, Any]:
        chat_id = await self._enabled_chat_id(user_id)
        if chat_id is None:
            return {"ok": False, "skipped": True}
        text = build_engagement_text(headline, message, self._public_web_url)
        return await self._bot.send_message(chat_id=chat_id, text=text)

    @staticmethod
    def _is_reminder_due_at(
        reminder: Dict[str, Any], local_dt: datetime, window_minutes: int = 5
    ) -> List[str]:
        """Kembalikan daftar slot HH:MM yang jatuh tempo dalam jendela [now - window + 1m .. now]."""
        return is_reminder_due_at(reminder, local_dt, window_minutes)

    async def dispatch_due_reminders(
        self,
        *,
        now_utc: Optional[datetime] = None,
        window_minutes: int = DEFAULT_DISPATCH_WINDOW_MINUTES,
    ) -> Dict[str, Any]:
        """Kirim seluruh pengingat aktif yang jatuh tempo ke Telegram secara idempoten."""
        utc_now = now_utc or datetime.now(timezone.utc)
        profiles = await self._repo.list_telegram_enabled_profiles()
        sender = ReminderPhaseSender(
            self._repo, self._bot, self._dose_repo, public_web_url=self._public_web_url
        )
        gate = asyncio.Semaphore(DISPATCH_CONCURRENCY)

        async def dispatch_profile(prof: Dict[str, Any]) -> None:
            patient_id = prof.get("id")
            chat_id = prof.get("telegram_chat_id")
            if not patient_id or chat_id is None:
                return
            async with gate:
                tz_name = prof.get("timezone") or "Asia/Jakarta"
                local_dt = local_time(utc_now, tz_name)
                reminders = await self._repo.list_active_reminders_for_patient(patient_id)
                for rem in reminders:
                    for scheduled_date, slot, phase in self._due_phases(rem, local_dt, window_minutes):
                        await sender.send(rem, patient_id, chat_id, tz_name, scheduled_date, slot, phase)

        # Pengguna diproses paralel (dibatasi) agar satu pengguna lambat tidak menunda pengingat lainnya.
        await asyncio.gather(*(dispatch_profile(prof) for prof in profiles))

        return {
            "status": "ok",
            "checked_profiles": len(profiles),
            "sent": sender.sent,
            "skipped_duplicate": sender.skipped,
            "failed": sender.failed,
            "dispatched_at_utc": utc_now.isoformat(),
        }

    @staticmethod
    def _due_phases(reminder: Dict[str, Any], now: datetime, window_minutes: int) -> List[tuple]:
        return due_phases(reminder, now, window_minutes)

    async def handle_dose_callback(self, update: Dict[str, Any]) -> Dict[str, Any]:
        callback = update.get("callback_query") or {}
        callback_id = str(callback.get("id") or "")
        data = str(callback.get("data") or "")
        chat_id = ((callback.get("message") or {}).get("chat") or {}).get("id")
        sender_id = (callback.get("from") or {}).get("id")
        if not callback_id or not chat_id or int(chat_id) != int(sender_id or 0) or not self._dose_repo:
            return {"ok": False}
        import re
        match = re.fullmatch(r"dose:([0-9a-fA-F-]{36}):(\d{8}):(\d{4})", data)
        if not match:
            await self._bot.answer_callback(callback_id, "Tombol ini tidak berlaku.")
            return {"ok": False}
        profile = await self._repo.get_profile_by_chat(int(chat_id))
        if not profile or not profile.get("telegram_notifications_enabled"):
            await self._bot.answer_callback(callback_id, "Hubungkan kembali Telegram di BantuSehat.")
            return {"ok": False}
        try:
            scheduled_date = datetime.strptime(match.group(2), "%Y%m%d").date()
            slot = f"{match.group(3)[:2]}:{match.group(3)[2:]}"
            state = await self._dose_repo.set_state(
                patient_id=profile["id"], reminder_id=match.group(1),
                scheduled_date=scheduled_date, scheduled_time=slot,
                status="taken", source="telegram",
            )
        except Exception:
            await self._bot.answer_callback(callback_id, "Gagal mencatat dosis. Buka halaman Pengingat.")
            return {"ok": False}
        await self._bot.answer_callback(callback_id, "Dosis sudah dicatat. Pengingat lanjutan berhenti.")
        return {"ok": True, "dose_state": state.get("status")}
