from datetime import datetime, timedelta, timezone
from html import escape as html_escape
from zoneinfo import ZoneInfo

from app.application.ports.consultation_notification_store import ConsultationNotificationStore
from app.application.ports.telegram_bot_gateway import TelegramBotGateway
from app.application.ports.web_push_gateway import WebPushGateway
from app.application.ports.web_push_repository import WebPushRepository


class DispatchConsultationNotificationsUseCase:
    def __init__(
        self,
        db: ConsultationNotificationStore,
        web_repo: WebPushRepository,
        bot: TelegramBotGateway,
        push: WebPushGateway,
        *,
        public_web_url: str,
    ):
        self._db = db
        self._web_repo = web_repo
        self._bot = bot
        self._push = push
        self._public_web_url = public_web_url

    async def _claim(self, appointment_id: str, recipient_id: str, channel: str,
                     destination: str, phase: str) -> bool:
        return bool(await self._db.rpc("claim_consultation_notification", {
            "p_appointment_id": appointment_id, "p_recipient_id": recipient_id,
            "p_channel": channel, "p_destination_key": destination, "p_phase": phase,
        }))

    async def _finish(self, appointment_id: str, recipient_id: str, channel: str,
                      destination: str, phase: str, ok: bool) -> None:
        await self._db.patch("consultation_notification_dispatches", {
            "appointment_id": f"eq.{appointment_id}", "recipient_id": f"eq.{recipient_id}",
            "channel": f"eq.{channel}", "destination_key": f"eq.{destination}",
            "phase": f"eq.{phase}",
        }, {"status": "sent" if ok else "failed"})

    async def dispatch_due(self, now_utc: datetime | None = None, window_minutes: int = 5) -> dict:
        now = now_utc or datetime.now(timezone.utc)
        window = timedelta(minutes=window_minutes)
        slots = await self._db.get("doctor_slots", {
            "and": f"(starts_at.gte.{(now + timedelta(hours=1) - window).isoformat()},"
                   f"starts_at.lte.{(now + timedelta(days=1) + window).isoformat()})",
            "select": "id,starts_at", "limit": "1000",
        })
        due = []
        for slot in slots:
            starts = datetime.fromisoformat(slot["starts_at"].replace("Z", "+00:00"))
            for phase, lead in (("day_before", timedelta(days=1)),
                                ("hour_before", timedelta(hours=1))):
                if now - window < starts - lead <= now:
                    due.append((slot, starts, phase))
        if not due:
            return {"status": "ok", "sent": 0, "failed": 0, "skipped": 0}
        slot_ids = ",".join(slot["id"] for slot, _, _ in due)
        appointments = await self._db.get("consultation_appointments", {
            "slot_id": f"in.({slot_ids})", "status": "eq.confirmed",
            "select": "id,slot_id,patient_id,doctor_id,note", "limit": "1000",
        })
        due_by_slot = {slot["id"]: (starts, phase) for slot, starts, phase in due}
        people_ids = sorted({id for a in appointments for id in (a["patient_id"], a["doctor_id"])})
        if not people_ids:
            return {"status": "ok", "sent": 0, "failed": 0, "skipped": 0}
        ids = ",".join(people_ids)
        profiles = await self._db.get("profiles", {
            "id": f"in.({ids})",
            "select": "id,timezone,telegram_chat_id,telegram_notifications_enabled,web_notifications_enabled",
        })
        profile_by_id = {p["id"]: p for p in profiles}
        members = await self._db.get("community_members", {
            "user_id": f"in.({ids})", "select": "user_id,display_name",
        })
        names = {m["user_id"]: m.get("display_name") or "Dokter" for m in members}
        sent = failed = skipped = 0
        for appointment in appointments:
            starts, phase = due_by_slot[appointment["slot_id"]]
            for recipient_id in (appointment["patient_id"], appointment["doctor_id"]):
                profile = profile_by_id.get(recipient_id, {})
                tz_name = profile.get("timezone") or "Asia/Jakarta"
                try:
                    local = starts.astimezone(ZoneInfo(tz_name))
                except Exception:
                    local = starts.astimezone(ZoneInfo("Asia/Jakarta"))
                    tz_name = "Asia/Jakarta"
                url = f"{self._public_web_url.rstrip('/')}/app/konsultasi/{appointment['id']}"
                message = (
                    f"<b>{'Pengingat Konsultasi — Besok' if phase == 'day_before' else 'Pengingat Konsultasi — 1 Jam Lagi'}</b>\n━━━━━━━━━━━━━━━━━━━━\n"
                    f"Dokter : {html_escape(names.get(appointment['doctor_id'], 'Dokter'))}\n"
                    f"Waktu : {local.strftime('%d-%m-%Y %H:%M')} {html_escape(tz_name)}\n"
                    + (f"Topik : {html_escape(appointment['note'])}\n" if appointment.get("note") else "")
                    + f'━━━━━━━━━━━━━━━━━━━━\n<a href="{html_escape(url)}">Buka konsultasi</a>'
                )
                chat_id = profile.get("telegram_chat_id")
                if profile.get("telegram_notifications_enabled") and chat_id is not None:
                    destination = str(chat_id)
                    if await self._claim(appointment["id"], recipient_id, "telegram", destination, phase):
                        result = await self._bot.send_message(int(chat_id), message)
                        ok = bool(result.get("ok"))
                        await self._finish(appointment["id"], recipient_id, "telegram", destination, phase, ok)
                        sent += int(ok)
                        failed += int(not ok)
                    else:
                        skipped += 1
                if profile.get("web_notifications_enabled"):
                    for subscription in await self._web_repo.list_subscriptions(recipient_id):
                        destination = subscription["id"]
                        if await self._claim(appointment["id"], recipient_id, "web", destination, phase):
                            ok, expired = await self._push.send(subscription, {
                                "title": "Pengingat BantuSehat", "body": "Buka aplikasi untuk melihat jadwal Anda.",
                                "url": f"/app/konsultasi/{appointment['id']}",
                                "tag": f"consultation:{appointment['id']}:{phase}",
                            })
                            await self._finish(appointment["id"], recipient_id, "web", destination, phase, ok)
                            if expired:
                                await self._web_repo.remove_subscription(recipient_id, subscription["endpoint"])
                            sent += int(ok)
                            failed += int(not ok)
                        else:
                            skipped += 1
        return {"status": "ok", "sent": sent, "failed": failed, "skipped": skipped}
