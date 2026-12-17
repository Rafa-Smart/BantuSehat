from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from app.application.ports.dose_repository import DoseRepository
from app.application.ports.telegram_profile_repository import TelegramProfileRepository
from app.application.ports.web_push_gateway import WebPushGateway
from app.application.ports.web_push_repository import WebPushRepository
from app.application.use_cases.manage_telegram_notifications import ManageTelegramNotificationsUseCase
from app.application.use_cases.telegram.telegram_reminder_dispatch import DEFAULT_DISPATCH_WINDOW_MINUTES


ALLOWED_PUSH_HOSTS = (
    "fcm.googleapis.com", "fcm.google.com", "updates.push.services.mozilla.com",
    "web.push.apple.com", "notify.windows.com",
)


class ManageWebNotificationsUseCase:
    def __init__(
        self,
        repo: WebPushRepository,
        reminder_repo: TelegramProfileRepository,
        dose_repo: DoseRepository,
        sender: WebPushGateway,
        public_key: str,
    ):
        self._repo = repo
        self._reminders = reminder_repo
        self._doses = dose_repo
        self._sender = sender
        self._public_key = public_key.strip()

    @property
    def push_configured(self) -> bool:
        """Server siap mengirim web push hanya jika kunci privat dan publik VAPID keduanya ada."""
        return bool(self._sender.is_configured and self._public_key)

    async def status(self, patient_id: str) -> dict[str, Any]:
        return {**await self._repo.get_status(patient_id),
                "push_configured": self.push_configured,
                "vapid_public_key": self._public_key if self.push_configured else ""}

    async def subscribe(self, patient_id: str, endpoint: str, p256dh: str, auth_secret: str) -> dict[str, Any]:
        host = (urlparse(endpoint).hostname or "").lower()
        if urlparse(endpoint).scheme != "https" or not any(
            host == suffix or host.endswith("." + suffix) for suffix in ALLOWED_PUSH_HOSTS
        ):
            raise ValueError("Endpoint push browser tidak didukung.")
        if not self._sender.is_configured or not self._public_key:
            raise RuntimeError("Web push belum dikonfigurasi di server.")
        await self._repo.add_subscription(patient_id, endpoint, p256dh, auth_secret)
        await self._repo.set_preferences(patient_id, web=True)
        return await self.status(patient_id)

    async def unsubscribe(self, patient_id: str, endpoint: str) -> dict[str, Any]:
        """Lepas satu browser. Jika tidak ada browser lain yang terdaftar, Web Push ikut dimatikan."""
        await self._repo.remove_subscription(patient_id, endpoint)
        if not await self._repo.list_subscriptions(patient_id):
            await self._repo.set_preferences(patient_id, web=False)
        return await self.status(patient_id)

    async def set_preferences(self, patient_id: str, web: bool | None, native: bool | None) -> dict[str, Any]:
        if web is True:
            if not self.push_configured:
                raise RuntimeError("Web push belum dikonfigurasi di server.")
            if not await self._repo.list_subscriptions(patient_id):
                raise ValueError("Aktifkan Web Push dari browser ini terlebih dahulu.")
        await self._repo.set_preferences(patient_id, web=web, native=native)
        return await self.status(patient_id)

    async def send_test(self, patient_id: str) -> dict[str, Any]:
        """Kirim push uji sungguhan ke semua browser pasien. Bukan pengingat obat."""
        if not self.push_configured:
            raise RuntimeError("Web push belum dikonfigurasi di server.")
        subscriptions = await self._repo.list_subscriptions(patient_id)
        if not subscriptions:
            raise ValueError("Browser ini belum terdaftar untuk notifikasi web.")
        sent = failed = 0
        for subscription in subscriptions:
            ok, expired = await self._sender.send(subscription, {
                "title": "Tes BantuSehat", "body": "Web push berfungsi. Ini bukan pengingat obat.",
                "url": "/app/pengingat", "tag": f"web-test:{subscription['id']}",
            })
            sent += int(ok)
            failed += int(not ok)
            if expired:
                await self._repo.remove_subscription(patient_id, subscription["endpoint"])
        if sent == 0:
            raise RuntimeError("Push gagal dikirim ke browser. Daftarkan ulang Web Push lalu coba lagi.")
        return {"ok": True, "sent": sent, "failed": failed}

    async def dispatch_due(self, now_utc: datetime | None = None,
                           window_minutes: int = DEFAULT_DISPATCH_WINDOW_MINUTES) -> dict[str, Any]:
        now_utc = now_utc or datetime.now(timezone.utc)
        sent = failed = skipped = 0
        for profile in await self._repo.list_web_enabled_profiles():
            patient_id = profile["id"]
            try:
                now = now_utc.astimezone(ZoneInfo(profile.get("timezone") or "Asia/Jakarta"))
            except Exception:
                now = now_utc.astimezone(ZoneInfo("Asia/Jakarta"))
            subscriptions = await self._repo.list_subscriptions(patient_id)
            if not subscriptions:
                continue
            for reminder in await self._reminders.list_active_reminders_for_patient(patient_id):
                for day, slot, phase in ManageTelegramNotificationsUseCase._due_phases(reminder, now, window_minutes):
                    if reminder.get("reminder_type") == "medication":
                        state = await self._doses.get_state(patient_id, reminder["id"], day, slot)
                        if state and state.get("status") == "taken":
                            skipped += len(subscriptions)
                            continue
                    for subscription in subscriptions:
                        claimed = await self._repo.claim(subscription["id"], reminder["id"], day.isoformat(), slot, phase)
                        if not claimed:
                            skipped += 1
                            continue
                        ok, expired = await self._sender.send(subscription, {
                            "title": "Pengingat BantuSehat", "body": "Buka aplikasi untuk melihat jadwal Anda.",
                            "url": "/app/pengingat", "tag": f"{reminder['id']}:{day}:{slot}:{phase}",
                        })
                        await self._repo.finish(subscription["id"], reminder["id"], day.isoformat(), slot,
                                                phase, "sent" if ok else "failed")
                        if expired:
                            await self._repo.remove_subscription(patient_id, subscription["endpoint"])
                        sent += int(ok)
                        failed += int(not ok)
        return {"status": "ok", "sent": sent, "failed": failed, "skipped": skipped,
                "dispatched_at_utc": now_utc.isoformat()}
