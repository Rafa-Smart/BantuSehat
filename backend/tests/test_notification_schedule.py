from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

import pytest

from app.application.use_cases.manage_dose_state import ManageDoseStateUseCase
from app.application.use_cases.manage_telegram_notifications import ManageTelegramNotificationsUseCase
from app.application.use_cases.manage_web_notifications import ManageWebNotificationsUseCase


REMINDER = {
    "reminder_type": "medication", "start_date": "2026-12-01", "end_date": "2026-12-31",
    "scheduled_times": ["08:00"],
}


@pytest.mark.parametrize("hour,minute,expected", [
    (8, 0, "due"), (8, 30, "plus30"),
    (9, 0, "plus60"), (9, 30, "plus90"),
])
def test_medication_dispatch_phases(hour: int, minute: int, expected: str):
    now = datetime(2026, 12, 4, hour, minute, tzinfo=ZoneInfo("Asia/Jakarta"))
    phases = ManageTelegramNotificationsUseCase._due_phases(REMINDER, now, 5)
    assert [(day, slot, phase) for day, slot, phase in phases] == [(date(2026, 12, 4), "08:00", expected)]


@pytest.mark.parametrize("hour,minute", [(7, 0), (7, 30), (7, 55), (6, 0)])
def test_no_notification_before_the_scheduled_hour(hour: int, minute: int):
    now = datetime(2026, 12, 4, hour, minute, tzinfo=ZoneInfo("Asia/Jakarta"))
    assert ManageTelegramNotificationsUseCase._due_phases(REMINDER, now, 30) == []


def test_midnight_boundary_does_not_notify_the_evening_before():
    reminder = {**REMINDER, "scheduled_times": ["00:30"]}
    before = datetime(2026, 12, 3, 23, 30, tzinfo=ZoneInfo("Asia/Jakarta"))
    on_time = datetime(2026, 12, 4, 0, 30, tzinfo=ZoneInfo("Asia/Jakarta"))
    assert ManageTelegramNotificationsUseCase._due_phases(reminder, before, 5) == []
    assert ManageTelegramNotificationsUseCase._due_phases(reminder, on_time, 5) == [
        (date(2026, 12, 4), "00:30", "due")
    ]


def test_no_fourth_repeat_after_ninety_minutes():
    now = datetime(2026, 12, 4, 10, 0, tzinfo=ZoneInfo("Asia/Jakarta"))
    assert ManageTelegramNotificationsUseCase._due_phases(REMINDER, now, 5) == []


class FakeDoseRepo:
    def __init__(self):
        self.calls = []

    async def set_state(self, **kwargs):
        self.calls.append(kwargs)
        return {"status": kwargs["status"]}


@pytest.mark.asyncio
async def test_correction_requires_explicit_action():
    repo = FakeDoseRepo()
    use_case = ManageDoseStateUseCase(repo)
    with pytest.raises(ValueError):
        await use_case.set_state(
            patient_id="patient", reminder_id="reminder", scheduled_date=datetime.now(timezone.utc).date(),
            scheduled_time="08:00", status="pending", source="web",
        )
    assert repo.calls == []


@pytest.mark.asyncio
async def test_web_push_rejects_non_push_endpoint():
    use_case = ManageWebNotificationsUseCase(None, None, None, type("Sender", (), {"is_configured": True})(), "key")
    with pytest.raises(ValueError):
        await use_case.subscribe("patient", "https://example.com/private", "key", "secret")
