"""Alur pembuatan pengingat lewat endpoint sync yang sebenarnya.

Autentikasi, persetujuan, rate limit, dan repository Supabase diganti dengan fake.
Route, validasi Pydantic, dan use case sync berjalan seperti di produksi.
"""

from datetime import datetime

import pytest
from zoneinfo import ZoneInfo
from fastapi.testclient import TestClient

from app.application.use_cases.manage_telegram_notifications import ManageTelegramNotificationsUseCase
from app.application.use_cases.sync_patient_reminders import SyncPatientRemindersUseCase
from app.composition.core import get_consume_patient_rate_limit_use_case
from app.composition.notifications import get_sync_patient_reminders_use_case
from app.domain.entities.patient_reminder import PatientReminder, ReminderType
from app.main import app
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.patient_security import get_current_user_id

PATIENT = "11111111-1111-4111-8111-111111111111"
SYNC_URL = "/api/v1/reminders/sync"


class FakeReminderRepo:
    def __init__(self):
        self.rows: dict[str, PatientReminder] = {}

    async def upsert_reminders(self, patient_id, reminders):
        for r in reminders:
            self.rows[r.id] = r
        return reminders

    async def get_reminder_updated_at(self, patient_id, ids):
        return {i: self.rows[i].updated_at for i in ids if i in self.rows}

    async def append_adherence_logs(self, patient_id, logs):
        return logs

    async def get_active_reminders(self, patient_id):
        return [r for r in self.rows.values() if r.is_active]

    async def get_adherence_history(self, patient_id, reminder_id=None):
        return []


class AllowAllRateLimit:
    async def execute(self, *args, **kwargs):
        return 0  # sisa waktu tunggu: 0 berarti boleh lanjut


@pytest.fixture
def client():
    repo = FakeReminderRepo()
    app.dependency_overrides[get_current_user_id] = lambda: PATIENT
    app.dependency_overrides[require_patient_consent] = lambda: None
    app.dependency_overrides[get_consume_patient_rate_limit_use_case] = lambda: AllowAllRateLimit()
    app.dependency_overrides[get_sync_patient_reminders_use_case] = lambda: SyncPatientRemindersUseCase(
        reminder_repo=repo, dose_repo=None
    )
    try:
        with TestClient(app) as c:
            c.repo = repo
            yield c
    finally:
        app.dependency_overrides.clear()


JAKARTA = ZoneInfo("Asia/Jakarta")


def _reminder(**overrides):
    body = {
        "id": "rem-1",
        "title": "Amlodipin",
        "reminder_type": "medication",
        "dosage_instructions": "1 tablet",
        "scheduled_times": ["08:00", "20:00"],
        "start_date": datetime.now(JAKARTA).date().isoformat(),
        "end_date": None,
        "is_active": True,
        "source": "manual",
        "updated_at": "2026-12-14T00:00:00+00:00",
    }
    body.update(overrides)
    return body


def test_created_reminder_is_stored_and_returned_as_active(client):
    response = client.post(SYNC_URL, json={"reminders": [_reminder()], "adherence_logs": []})

    assert response.status_code == 200
    body = response.json()
    assert body["synced_reminders_count"] == 1
    assert [r["id"] for r in body["active_reminders"]] == ["rem-1"]
    stored = client.repo.rows["rem-1"]
    assert stored.patient_id == PATIENT
    assert stored.reminder_type == ReminderType.MEDICATION
    assert stored.scheduled_times == ["08:00", "20:00"]


def test_loose_time_format_is_normalized_before_storage(client):
    response = client.post(SYNC_URL, json={
        "reminders": [_reminder(scheduled_times=["8:00", "bukan-jam", "25:00", "20:00"])],
        "adherence_logs": [],
    })

    assert response.status_code == 200
    assert client.repo.rows["rem-1"].scheduled_times == ["08:00", "20:00"]


def test_one_bad_slot_does_not_fail_the_whole_sync(client):
    # Klien mengirim semua pengingat lokal sekaligus. Data rusak tidak boleh memblokir sisanya.
    response = client.post(SYNC_URL, json={
        "reminders": [_reminder(id="ok-1"), _reminder(id="rusak", scheduled_times=["x"])],
        "adherence_logs": [],
    })

    assert response.status_code == 200
    assert "ok-1" in client.repo.rows
    # Catatan: server belum menolak pengingat aktif tanpa jam. Klien (web dan Flutter) yang mencegahnya.
    assert client.repo.rows["rusak"].scheduled_times == []


def test_created_reminder_is_due_for_dispatch_at_its_time(client):
    client.post(SYNC_URL, json={"reminders": [_reminder()], "adherence_logs": []})
    stored = client.repo.rows["rem-1"]

    row = {
        "id": stored.id, "reminder_type": stored.reminder_type.value, "title": stored.title,
        "start_date": stored.start_date, "end_date": None,
        "scheduled_times": stored.scheduled_times,
    }
    today = datetime.now(JAKARTA).date()
    at_eight = datetime(today.year, today.month, today.day, 8, 0, tzinfo=JAKARTA)
    phases = ManageTelegramNotificationsUseCase._due_phases(row, at_eight, 30)
    assert ("due", "08:00") in [(phase, slot) for _, slot, phase in phases]
