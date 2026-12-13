from datetime import datetime, timedelta, timezone
from html import escape as html_escape
from zoneinfo import ZoneInfo

from app.application.ports.consultation_notification_store import ConsultationNotificationStore
from app.application.ports.telegram_bot_gateway import TelegramBotGateway
from app.application.ports.web_push_gateway import WebPushGateway
from app.application.ports.web_push_repository import WebPushRepository


def _due_slots(slots: list, now: datetime, window: timedelta) -> list:
    due = []
    for slot in slots:
        starts = datetime.fromisoformat(slot["starts_at"].replace("Z", "+00:00"))
        for phase, lead in (("day_before", timedelta(days=1)),
                            ("hour_before", timedelta(hours=1))):
            if now - window < starts - lead <= now:
                due.append((slot, starts, phase))
    return due


def _localize(starts: datetime, tz_name: str) -> tuple[datetime, str]:
    try:
        return starts.astimezone(ZoneInfo(tz_name)), tz_name
    except Exception:
        return starts.astimezone(ZoneInfo("Asia/Jakarta")), "Asia/Jakarta"


def _consultation_message(appointment: dict, phase: str, doctor_name: str, local: datetime,
                          tz_name: str, url: str) -> str:
    return (
        f"<b>{'Pengingat Konsultasi — Besok' if phase == 'day_before' else 'Pengingat Konsultasi — 1 Jam Lagi'}</b>\n━━━━━━━━━━━━━━━━━━━━\n"
        f"Dokter : {html_escape(doctor_name)}\n"
        f"Waktu : {local.strftime('%d-%m-%Y %H:%M')} {html_escape(tz_name)}\n"
        + (f"Topik : {html_escape(appointment['note'])}\n" if appointment.get("note") else "")
        + f'━━━━━━━━━━━━━━━━━━━━\n<a href="{html_escape(url)}">Buka konsultasi</a>'
    )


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

    async def _fetch_people(self, people_ids: list) -> tuple[dict, dict]:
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
        return profile_by_id, names

    async def _notify_telegram(self, appointment: dict, recipient_id: str, profile: dict,
                               phase: str, message: str) -> tuple[int, int, int]:
        chat_id = profile.get("telegram_chat_id")
        if not (profile.get("telegram_notifications_enabled") and chat_id is not None):
            return 0, 0, 0
        destination = str(chat_id)
        if not await self._claim(appointment["id"], recipient_id, "telegram", destination, phase):
            return 0, 0, 1
        result = await self._bot.send_message(int(chat_id), message)
        ok = bool(result.get("ok"))
        await self._finish(appointment["id"], recipient_id, "telegram", destination, phase, ok)
        return int(ok), int(not ok), 0

    async def _notify_web(self, appointment: dict, recipient_id: str, profile: dict,
                          phase: str) -> tuple[int, int, int]:
        sent = failed = skipped = 0
        if not profile.get("web_notifications_enabled"):
            return sent, failed, skipped
        for subscription in await self._web_repo.list_subscriptions(recipient_id):
            destination = subscription["id"]
            if not await self._claim(appointment["id"], recipient_id, "web", destination, phase):
                skipped += 1
                continue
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
        return sent, failed, skipped

    async def dispatch_due(self, now_utc: datetime | None = None, window_minutes: int = 5) -> dict:
        now = now_utc or datetime.now(timezone.utc)
        window = timedelta(minutes=window_minutes)
        slots = await self._db.get("doctor_slots", {
            "and": f"(starts_at.gte.{(now + timedelta(hours=1) - window).isoformat()},"
                   f"starts_at.lte.{(now + timedelta(days=1) + window).isoformat()})",
            "select": "id,starts_at", "limit": "1000",
        })
        due = _due_slots(slots, now, window)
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
        profile_by_id, names = await self._fetch_people(people_ids)
        totals = [0, 0, 0]
        for appointment in appointments:
            starts, phase = due_by_slot[appointment["slot_id"]]
            for recipient_id in (appointment["patient_id"], appointment["doctor_id"]):
                profile = profile_by_id.get(recipient_id, {})
                local, tz_name = _localize(starts, profile.get("timezone") or "Asia/Jakarta")
                url = f"{self._public_web_url.rstrip('/')}/app/konsultasi/{appointment['id']}"
                message = _consultation_message(
                    appointment, phase, names.get(appointment["doctor_id"], "Dokter"), local, tz_name, url)
                telegram = await self._notify_telegram(appointment, recipient_id, profile, phase, message)
                web = await self._notify_web(appointment, recipient_id, profile, phase)
                totals = [a + b + c for a, b, c in zip(totals, telegram, web)]
        sent, failed, skipped = totals
        return {"status": "ok", "sent": sent, "failed": failed, "skipped": skipped}
