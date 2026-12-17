"""Due-phase scheduling (pure) and idempotent per-phase dispatch of Telegram reminders."""

from datetime import date, datetime, time, timedelta
from typing import Any, Dict, List, Optional
from zoneinfo import ZoneInfo

from app.application.ports.dose_repository import DoseRepository
from app.application.ports.telegram_bot_gateway import TelegramBotGateway
from app.application.ports.telegram_profile_repository import TelegramProfileRepository
from app.application.use_cases.telegram.telegram_messages import build_dose_markup, build_reminder_text

# Tidak ada fase sebelum jam minum: notifikasi pertama baru dikirim tepat di jamnya (due).
# Fase plus* hanya pengingat lanjutan setelah jam lewat dan berhenti begitu dosis dikonfirmasi.
MEDICATION_PHASES = [("due", 0), ("plus30", 30), ("plus60", 60), ("plus90", 90)]

# Cron dispatch jalan tiap 5 menit. Jendela 30 menit memberi beberapa kesempatan kirim atau
# kirim ulang untuk satu fase (klaim di database mencegah pesan ganda), sehingga satu run
# yang telat atau gagal tidak membuat pengingat hilang. Fase obat berjarak 30 menit,
# jadi jendela tiap fase tidak pernah tumpang tindih.
DEFAULT_DISPATCH_WINDOW_MINUTES = 30
MAX_DISPATCH_WINDOW_MINUTES = 30


def _parse_slot(slot: Any) -> Optional[tuple]:
    if not isinstance(slot, str) or ":" not in slot:
        return None
    parts = slot.strip().split(":")
    if len(parts) != 2:
        return None
    try:
        return int(parts[0]), int(parts[1])
    except ValueError:
        return None


def is_reminder_due_at(reminder: Dict[str, Any], local_dt: datetime, window_minutes: int = 5) -> List[str]:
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
        parsed = _parse_slot(slot)
        if parsed is None:
            continue
        hour, minute = parsed
        diff = now_minutes - (hour * 60 + minute)
        if 0 <= diff < max(1, window_minutes):
            due_slots.append(f"{hour:02d}:{minute:02d}")
    return due_slots


def _day_in_range(reminder: Dict[str, Any], day_text: str) -> bool:
    if day_text < str(reminder.get("start_date") or day_text)[:10]:
        return False
    end = str(reminder.get("end_date") or "")[:10]
    return not (end and day_text > end)


def due_phases(reminder: Dict[str, Any], now: datetime, window_minutes: int) -> List[tuple]:
    phases = [("due", 0)]
    if reminder.get("reminder_type") == "medication":
        phases = MEDICATION_PHASES
    slots = reminder.get("scheduled_times") or []
    if not isinstance(slots, list):
        return []
    result = []
    for offset in (-1, 0, 1):
        day = now.date() + timedelta(days=offset)
        if not _day_in_range(reminder, day.isoformat()):
            continue
        for slot in slots:
            try:
                hour, minute = map(int, slot.split(":"))
                if not 0 <= hour <= 23 or not 0 <= minute <= 59:
                    continue
                due_at = datetime.combine(day, time(hour, minute), now.tzinfo)
            except (ValueError, TypeError, AttributeError):
                continue
            for phase, delta in phases:
                elapsed = (now - (due_at + timedelta(minutes=delta))).total_seconds() / 60
                if 0 <= elapsed < max(1, window_minutes):
                    result.append((day, f"{hour:02d}:{minute:02d}", phase))
    return result


def local_time(utc_now: datetime, tz_name: str) -> datetime:
    try:
        return utc_now.astimezone(ZoneInfo(tz_name))
    except Exception:
        return utc_now.astimezone(ZoneInfo("Asia/Jakarta"))


class ReminderPhaseSender:
    """Sends one due phase at most once (dose state, claim/record) and tallies the outcome."""

    def __init__(
        self,
        repo: TelegramProfileRepository,
        bot: TelegramBotGateway,
        dose_repo: Optional[DoseRepository],
        *,
        public_web_url: str,
    ):
        self._repo = repo
        self._bot = bot
        self._dose_repo = dose_repo
        self._public_web_url = public_web_url
        self.sent = 0
        self.skipped = 0
        self.failed = 0

    async def _should_send(self, rem: Dict[str, Any], patient_id: str, chat_id: Any,
                           scheduled_date: date, slot: str, phase: str) -> bool:
        date_str = scheduled_date.isoformat()
        if self._dose_repo and rem.get("reminder_type") == "medication":
            state = await self._dose_repo.get_state(patient_id, rem["id"], scheduled_date, slot)
            if state and state.get("status") == "taken":
                return False
        if self._dose_repo:
            return await self._repo.claim_dispatch(
                reminder_id=rem["id"], patient_id=patient_id,
                scheduled_date=date_str, scheduled_time=slot,
                phase=phase, telegram_chat_id=int(chat_id),
            )
        return not await self._repo.has_dispatch_record(rem["id"], date_str, slot)

    async def send(self, rem: Dict[str, Any], patient_id: str, chat_id: Any, tz_name: str,
                   scheduled_date: date, slot: str, phase: str) -> None:
        if not await self._should_send(rem, patient_id, chat_id, scheduled_date, slot, phase):
            self.skipped += 1
            return
        msg = build_reminder_text(rem, scheduled_date, slot, phase, tz_name, self._public_web_url)
        markup = None
        if self._dose_repo and rem.get("reminder_type") == "medication":
            markup = build_dose_markup(rem, scheduled_date, slot)
        if markup:
            res = await self._bot.send_message(chat_id=int(chat_id), text=msg, reply_markup=markup)
        else:
            res = await self._bot.send_message(chat_id=int(chat_id), text=msg)
        await self._record(rem, patient_id, chat_id, scheduled_date, slot, phase, res)

    async def _record(self, rem: Dict[str, Any], patient_id: str, chat_id: Any, scheduled_date: date,
                      slot: str, phase: str, res: Dict[str, Any]) -> None:
        common = dict(
            reminder_id=rem["id"], patient_id=patient_id, scheduled_date=scheduled_date.isoformat(),
            scheduled_time=slot, phase=phase, telegram_chat_id=int(chat_id),
        )
        if res.get("ok"):
            self.sent += 1
            await self._repo.record_dispatch(**common, status="sent", telegram_message_id=res.get("message_id"))
        else:
            self.failed += 1
            await self._repo.record_dispatch(**common, status="failed", error_detail=str(res.get("error") or "unknown"))
