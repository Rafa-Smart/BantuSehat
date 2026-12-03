from datetime import datetime, timezone
from html import escape as html_escape
from typing import Any, Dict, List, Optional
from zoneinfo import ZoneInfo

from app.domain.services.telegram_auth_verifier import (
    get_telegram_login_validation_error,
    normalize_indonesia_phone,
    normalize_timezone,
)
from app.infrastructure.database.supabase_telegram_profile_repository import (
    SupabaseTelegramProfileRepository,
)
from app.infrastructure.notifications.telegram_bot_client import TelegramBotClient


class ManageTelegramNotificationsUseCase:
    """
    Fat Use Case: Mengelola nomor HP pasien, penautan Telegram Login Widget
    (data-request-access="write"), pesan tes, serta pengiriman terjadwal pengingat obat/luka.
    """

    def __init__(
        self,
        repo: SupabaseTelegramProfileRepository,
        bot_client: TelegramBotClient,
        bot_token: str,
        bot_username: str = "BantuSehatBot",
    ):
        self._repo = repo
        self._bot = bot_client
        self._bot_token = (bot_token or "").strip()
        self._bot_username = (bot_username or "BantuSehatBot").lstrip("@")

    def _serialize_status(
        self,
        profile: Optional[Dict[str, Any]],
        bot_identity: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        p = profile or {}
        phone = p.get("phone_number") or None
        chat_id = p.get("telegram_chat_id")
        is_linked = chat_id is not None
        identity = bot_identity or {}
        actual_username = str(identity.get("username") or "").lstrip("@")
        identity_checked = bool(identity)
        identity_matches = bool(
            identity.get("ok")
            and actual_username
            and actual_username.casefold() == self._bot_username.casefold()
        )
        if identity.get("ok"):
            identity_valid: Optional[bool] = identity_matches
        elif identity.get("error_code") in {"invalid_token", "not_configured"}:
            identity_valid = False
        else:
            identity_valid = None
        return {
            "phone_number": phone,
            "has_phone_number": bool(phone),
            "timezone": p.get("timezone") or "Asia/Jakarta",
            "bot_username": self._bot_username,
            "bot_configured": self._bot.is_configured,
            "bot_identity_checked": identity_checked,
            "bot_identity_valid": identity_valid if identity_checked else None,
            "bot_identity_error": identity.get("error_code") if identity_checked else None,
            "is_linked": is_linked,
            "telegram_username": p.get("telegram_username"),
            "telegram_first_name": p.get("telegram_first_name"),
            "telegram_notifications_enabled": bool(p.get("telegram_notifications_enabled")) and is_linked,
            "telegram_linked_at": p.get("telegram_linked_at"),
        }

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
        profile = await self._repo.get_profile(user_id)
        if not profile or not (profile.get("phone_number") or "").strip():
            raise ValueError(
                "Simpan nomor HP Anda di Pengaturan terlebih dahulu sebelum menghubungkan Telegram."
            )

        if not self._bot_token:
            raise RuntimeError("TELEGRAM_BOT_TOKEN belum dikonfigurasi di server.")

        identity = await self._bot.get_identity()
        if identity.get("error_code") == "invalid_token":
            raise RuntimeError(
                "Token bot Telegram di server sudah tidak valid atau telah dicabut. "
                "Perbarui TELEGRAM_BOT_TOKEN untuk @"
                f"{self._bot_username}, lalu restart backend."
            )
        if identity.get("ok"):
            actual_username = str(identity.get("username") or "").lstrip("@")
            if not actual_username or actual_username.casefold() != self._bot_username.casefold():
                raise RuntimeError(
                    "Konfigurasi bot Telegram tidak cocok: TELEGRAM_BOT_TOKEN bukan milik @"
                    f"{self._bot_username}. Perbarui token bot yang benar di server."
                )

        validation_error = get_telegram_login_validation_error(
            widget_payload, self._bot_token, now_ts=now_ts
        )
        if validation_error == "expired":
            raise PermissionError(
                "Login Telegram sudah kedaluwarsa. Muat ulang halaman lalu klik Login with Telegram kembali."
            )
        if validation_error:
            raise PermissionError(
                "Tanda tangan Telegram Login tidak cocok dengan bot yang dikonfigurasi. "
                f"Pastikan token terbaru untuk @{self._bot_username} terpasang di backend."
            )

        chat_id = int(widget_payload["id"])
        username = widget_payload.get("username")
        first_name = widget_payload.get("first_name")
        now_iso = datetime.now(timezone.utc).isoformat()

        updated = await self._repo.update_profile(
            user_id,
            {
                "telegram_chat_id": chat_id,
                "telegram_username": username,
                "telegram_first_name": first_name,
                "telegram_notifications_enabled": True,
                "telegram_linked_at": now_iso,
                "updated_at": now_iso,
            },
        )

        safe_name = html_escape(str(first_name or username or "Sahabat BantuSehat"))
        welcome_text = (
            f"<b>BantuSehat Terhubung!</b>\n\n"
            f"Halo {safe_name}, pengingat obat dan perawatan luka Anda kini aktif di Telegram.\n"
            f"Bot <b>@{html_escape(self._bot_username)}</b> akan mengirimkan notifikasi otomatis sesuai jadwal terapi Anda."
        )
        welcome_res = await self._bot.send_message(chat_id=chat_id, text=welcome_text)

        result = self._serialize_status(updated)
        result["welcome_sent"] = bool(welcome_res.get("ok"))
        if not welcome_res.get("ok"):
            result["welcome_error"] = welcome_res.get("error")
        return result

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
        if category == "community":
            text = (
                "<b>[Komunitas BantuSehat] Tes Notifikasi</b>\n\n"
                f"Postingan &amp; diskusi baru di Komunitas akan dikirimkan ke chat ini ({now_local} {tz_name})."
            )
        elif category == "engagement":
            text = (
                "<b>[Sistem BantuSehat] Tes Pengingat Fitur</b>\n\n"
                f"Pengingat pintar (fitur belum dibuka / tidak aktif 2 hari) siap dikirim ({now_local} {tz_name})."
            )
        else:
            text = (
                "<b>Tes Notifikasi Pengingat BantuSehat</b>\n\n"
                f"Pengingat Telegram Anda berfungsi dengan baik ({now_local} {tz_name}).\n"
                "Jadwal minum obat, info komunitas, dan pengingat sistem siap dikirim ke chat ini."
            )
        res = await self._bot.send_message(chat_id=chat_id, text=text)
        if not res.get("ok"):
            raise RuntimeError(str(res.get("error") or "Gagal mengirim pesan tes ke Telegram."))
        return {"ok": True, "message_id": res.get("message_id")}

    async def send_community_notification(
        self,
        user_id: str,
        post_title: str,
        author_name: str = "Anggota Komunitas",
    ) -> Dict[str, Any]:
        profile = await self._repo.get_profile(user_id)
        if (
            not profile
            or profile.get("telegram_chat_id") is None
            or not profile.get("telegram_notifications_enabled")
        ):
            return {"ok": False, "skipped": True}
        text = (
            "<b>[Komunitas BantuSehat] Postingan Baru</b>\n\n"
            f"<b>{html_escape(author_name)}</b> membagikan topik:\n"
            f"• <i>{html_escape(post_title)}</i>\n\n"
            "Buka tab Komunitas di BantuSehat untuk membaca &amp; berdiskusi."
        )
        return await self._bot.send_message(chat_id=int(profile["telegram_chat_id"]), text=text)

    async def send_system_engagement_notification(
        self,
        user_id: str,
        headline: str,
        message: str,
    ) -> Dict[str, Any]:
        profile = await self._repo.get_profile(user_id)
        if (
            not profile
            or profile.get("telegram_chat_id") is None
            or not profile.get("telegram_notifications_enabled")
        ):
            return {"ok": False, "skipped": True}
        text = (
            f"<b>[Info Sistem BantuSehat] {html_escape(headline)}</b>\n\n"
            f"{html_escape(message)}"
        )
        return await self._bot.send_message(chat_id=int(profile["telegram_chat_id"]), text=text)

    @staticmethod
    def _is_reminder_due_at(
        reminder: Dict[str, Any], local_dt: datetime, window_minutes: int = 5
    ) -> List[str]:
        """Kembalikan daftar slot HH:MM yang jatuh tempo dalam jendela [now - window + 1m .. now]."""
        today_str = local_dt.strftime("%Y-%m-%d")
        start_date = (reminder.get("start_date") or "")[:10]
        end_date = (reminder.get("end_date") or "")[:10]
        if start_date and today_str < start_date:
            return []
        if end_date and today_str > end_date:
            return []

        now_minutes = local_dt.hour * 60 + local_dt.minute
        due_slots: List[str] = []
        raw_times = reminder.get("scheduled_times") or []
        if not isinstance(raw_times, list):
            return []

        for slot in raw_times:
            if not isinstance(slot, str) or ":" not in slot:
                continue
            parts = slot.strip().split(":")
            if len(parts) != 2:
                continue
            try:
                slot_minutes = int(parts[0]) * 60 + int(parts[1])
            except ValueError:
                continue
            diff = now_minutes - slot_minutes
            if 0 <= diff < max(1, window_minutes):
                due_slots.append(f"{int(parts[0]):02d}:{int(parts[1]):02d}")
        return due_slots

    async def dispatch_due_reminders(
        self,
        *,
        now_utc: Optional[datetime] = None,
        window_minutes: int = 5,
    ) -> Dict[str, Any]:
        """Kirim seluruh pengingat aktif yang jatuh tempo ke Telegram secara idempoten."""
        utc_now = now_utc or datetime.now(timezone.utc)
        profiles = await self._repo.list_telegram_enabled_profiles()
        checked_profiles = len(profiles)
        sent_count = 0
        skipped_count = 0
        failed_count = 0

        for prof in profiles:
            patient_id = prof.get("id")
            chat_id = prof.get("telegram_chat_id")
            if not patient_id or chat_id is None:
                continue
            tz_name = prof.get("timezone") or "Asia/Jakarta"
            try:
                local_dt = utc_now.astimezone(ZoneInfo(tz_name))
            except Exception:
                local_dt = utc_now.astimezone(ZoneInfo("Asia/Jakarta"))
            today_str = local_dt.strftime("%Y-%m-%d")

            reminders = await self._repo.list_active_reminders_for_patient(patient_id)
            for rem in reminders:
                due_slots = self._is_reminder_due_at(rem, local_dt, window_minutes=window_minutes)
                for slot in due_slots:
                    if await self._repo.has_dispatch_record(rem["id"], today_str, slot):
                        skipped_count += 1
                        continue

                    r_type = "Perawatan Luka" if rem.get("reminder_type") == "wound_care" else "Minum Obat"
                    title = html_escape(str(rem.get("title") or "Jadwal Terapi"))
                    dosage = html_escape(str(rem.get("dosage_instructions") or "Ikuti anjuran dokter."))
                    msg = (
                        f"<b>Pengingat {r_type} — {slot}</b>\n\n"
                        f"• <b>{title}</b>\n"
                        f"• Catatan: {dosage}\n\n"
                        "Buka aplikasi BantuSehat untuk menandai <i>Sudah Diminum / Selesai</i>."
                    )
                    res = await self._bot.send_message(chat_id=int(chat_id), text=msg)
                    if res.get("ok"):
                        sent_count += 1
                        await self._repo.record_dispatch(
                            reminder_id=rem["id"],
                            patient_id=patient_id,
                            scheduled_date=today_str,
                            scheduled_time=slot,
                            telegram_chat_id=int(chat_id),
                            status="sent",
                            telegram_message_id=res.get("message_id"),
                        )
                    else:
                        failed_count += 1
                        await self._repo.record_dispatch(
                            reminder_id=rem["id"],
                            patient_id=patient_id,
                            scheduled_date=today_str,
                            scheduled_time=slot,
                            telegram_chat_id=int(chat_id),
                            status="failed",
                            error_detail=str(res.get("error") or "unknown"),
                        )

        return {
            "status": "ok",
            "checked_profiles": checked_profiles,
            "sent": sent_count,
            "skipped_duplicate": skipped_count,
            "failed": failed_count,
            "dispatched_at_utc": utc_now.isoformat(),
        }
