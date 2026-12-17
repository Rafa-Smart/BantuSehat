"""Alur pengiriman pengingat: jendela cron, retry fase yang gagal, dan aturan web push."""

from datetime import date, datetime
from zoneinfo import ZoneInfo

import pytest

from app.application.use_cases.manage_web_notifications import ManageWebNotificationsUseCase
from app.application.use_cases.manage_telegram_notifications import ManageTelegramNotificationsUseCase
from app.application.use_cases.telegram.telegram_reminder_dispatch import (
    DEFAULT_DISPATCH_WINDOW_MINUTES,
    MAX_DISPATCH_WINDOW_MINUTES,
    ReminderPhaseSender,
)

JAKARTA = ZoneInfo("Asia/Jakarta")
REMINDER = {
    "id": "rem-1", "reminder_type": "medication", "title": "Amlodipin",
    "start_date": "2026-12-01", "end_date": "2026-12-31", "scheduled_times": ["08:00"],
}


def _phases(hour: int, minute: int, window: int):
    now = datetime(2026, 12, 4, hour, minute, tzinfo=JAKARTA)
    return ManageTelegramNotificationsUseCase._due_phases(REMINDER, now, window)


def test_default_window_covers_cron_delay_of_several_runs():
    # Cron tiap 5 menit: jendela default harus mencakup beberapa run, bukan satu.
    assert DEFAULT_DISPATCH_WINDOW_MINUTES == 30
    assert MAX_DISPATCH_WINDOW_MINUTES == 30
    # Run yang telat 20 menit setelah jadwal 08:00 tetap mengirim fase "due".
    assert [p for _, _, p in _phases(8, 20, DEFAULT_DISPATCH_WINDOW_MINUTES)] == ["due"]
    # Dengan jendela lama (5 menit) run yang sama sudah tidak mengirim apa pun.
    assert _phases(8, 20, 5) == []


def test_each_minute_maps_to_at_most_one_phase_per_slot():
    # Fase obat berjarak 30 menit, jadi jendela 30 menit tidak boleh tumpang tindih.
    for offset in range(0, 150):
        total = 8 * 60 + offset
        hour, minute = divmod(total, 60)
        phases = _phases(hour, minute, DEFAULT_DISPATCH_WINDOW_MINUTES)
        assert len(phases) <= 1, (hour, minute, phases)


class FakeBot:
    def __init__(self, results):
        self.results = list(results)
        self.sent = []

    async def send_message(self, chat_id, text, reply_markup=None):
        self.sent.append(chat_id)
        return self.results.pop(0)


class FakeDoseRepo:
    async def get_state(self, patient_id, reminder_id, scheduled_date, scheduled_time):
        return None


class FakeTelegramRepo:
    """Meniru aturan RPC claim_telegram_reminder_dispatch: 'failed' boleh diklaim ulang."""

    def __init__(self):
        self.rows = {}

    async def claim_dispatch(self, *, reminder_id, patient_id, scheduled_date, scheduled_time, phase, telegram_chat_id):
        key = (reminder_id, scheduled_date, scheduled_time, phase)
        row = self.rows.get(key)
        if row is None or row["status"] == "failed":
            self.rows[key] = {"status": "pending"}
            return True
        return False

    async def record_dispatch(self, *, reminder_id, patient_id, scheduled_date, scheduled_time,
                              telegram_chat_id, status, phase="due", telegram_message_id=None, error_detail=None):
        self.rows[(reminder_id, scheduled_date, scheduled_time, phase)] = {"status": status}


@pytest.mark.asyncio
async def test_failed_phase_is_retried_by_a_later_run_within_window():
    repo = FakeTelegramRepo()
    bot = FakeBot([{"ok": False, "error": "timeout"}, {"ok": True, "message_id": 7}])
    sender = ReminderPhaseSender(repo, bot, dose_repo=FakeDoseRepo(), public_web_url="https://example.test")
    day = date(2026, 12, 4)

    await sender.send(REMINDER, "patient", 111, "Asia/Jakarta", day, "08:00", "due")
    assert sender.failed == 1 and sender.sent == 0

    # Run cron berikutnya masih dalam jendela: fase yang gagal harus dicoba lagi.
    await sender.send(REMINDER, "patient", 111, "Asia/Jakarta", day, "08:00", "due")
    assert sender.sent == 1
    assert bot.sent == [111, 111]


@pytest.mark.asyncio
async def test_sent_phase_is_never_sent_twice():
    repo = FakeTelegramRepo()
    bot = FakeBot([{"ok": True, "message_id": 1}, {"ok": True, "message_id": 2}])
    sender = ReminderPhaseSender(repo, bot, dose_repo=FakeDoseRepo(), public_web_url="https://example.test")
    day = date(2026, 12, 4)

    await sender.send(REMINDER, "patient", 111, "Asia/Jakarta", day, "08:00", "due")
    await sender.send(REMINDER, "patient", 111, "Asia/Jakarta", day, "08:00", "due")
    assert sender.sent == 1 and sender.skipped == 1
    assert bot.sent == [111]


class FakeWebRepo:
    def __init__(self, subscriptions=None, web_enabled=False):
        self.subscriptions = list(subscriptions or [])
        self.web_enabled = web_enabled

    async def get_status(self, patient_id):
        return {"web_enabled": self.web_enabled, "native_enabled": True,
                "has_web_subscription": bool(self.subscriptions)}

    async def list_subscriptions(self, patient_id):
        return list(self.subscriptions)

    async def remove_subscription(self, patient_id, endpoint):
        self.subscriptions = [s for s in self.subscriptions if s["endpoint"] != endpoint]

    async def set_preferences(self, patient_id, *, web=None, native=None):
        if web is not None:
            self.web_enabled = web


class FakeSender:
    def __init__(self, configured=True, outcome=(True, False)):
        self.is_configured = configured
        self.outcome = outcome
        self.payloads = []

    async def send(self, subscription, payload):
        self.payloads.append(payload)
        return self.outcome


SUB = {"id": "sub-1", "endpoint": "https://fcm.googleapis.com/x", "p256dh": "k", "auth_secret": "a"}


@pytest.mark.asyncio
async def test_status_reports_push_not_ready_without_vapid_keys():
    use_case = ManageWebNotificationsUseCase(FakeWebRepo([SUB], True), None, None,
                                             FakeSender(configured=False), "public")
    status = await use_case.status("patient")
    assert status["push_configured"] is False
    assert status["vapid_public_key"] == ""


@pytest.mark.asyncio
async def test_enabling_web_push_is_refused_when_server_not_configured():
    repo = FakeWebRepo([SUB])
    use_case = ManageWebNotificationsUseCase(repo, None, None, FakeSender(configured=False), "")
    with pytest.raises(RuntimeError):
        await use_case.set_preferences("patient", True, None)
    assert repo.web_enabled is False


@pytest.mark.asyncio
async def test_enabling_web_push_is_refused_without_a_browser_subscription():
    repo = FakeWebRepo([])
    use_case = ManageWebNotificationsUseCase(repo, None, None, FakeSender(), "public")
    with pytest.raises(ValueError):
        await use_case.set_preferences("patient", True, None)
    assert repo.web_enabled is False


@pytest.mark.asyncio
async def test_disabling_last_browser_turns_web_push_off():
    repo = FakeWebRepo([SUB], web_enabled=True)
    use_case = ManageWebNotificationsUseCase(repo, None, None, FakeSender(), "public")
    status = await use_case.unsubscribe("patient", SUB["endpoint"])
    assert repo.subscriptions == []
    assert repo.web_enabled is False
    assert status["web_enabled"] is False


@pytest.mark.asyncio
async def test_test_push_sends_real_push_and_drops_expired_browser():
    repo = FakeWebRepo([SUB], web_enabled=True)
    sender = FakeSender(outcome=(False, True))
    use_case = ManageWebNotificationsUseCase(repo, None, None, sender, "public")
    with pytest.raises(RuntimeError):
        await use_case.send_test("patient")
    assert repo.subscriptions == []
    assert sender.payloads[0]["title"] == "Tes BantuSehat"


@pytest.mark.asyncio
async def test_test_push_needs_a_registered_browser():
    use_case = ManageWebNotificationsUseCase(FakeWebRepo([]), None, None, FakeSender(), "public")
    with pytest.raises(ValueError):
        await use_case.send_test("patient")


@pytest.mark.asyncio
async def test_test_push_success_reports_counts():
    use_case = ManageWebNotificationsUseCase(FakeWebRepo([SUB]), None, None, FakeSender(), "public")
    assert await use_case.send_test("patient") == {"ok": True, "sent": 1, "failed": 0}
