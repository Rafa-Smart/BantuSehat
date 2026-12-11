"""Characterization of configuration and NLM lookups used by application use cases.

The `build_*` helpers are the only wiring seams: they change when configuration
and the NLM lookup are injected instead of read from module globals.
"""

from datetime import datetime, timezone
from unittest.mock import patch

import pytest

from app.application.use_cases.dispatch_consultation_notifications import (
    DispatchConsultationNotificationsUseCase,
)
from app.application.use_cases.manage_telegram_notifications import (
    ManageTelegramNotificationsUseCase,
)
from app.application.use_cases.suggest_medical_terms import SuggestMedicalTermsUseCase
from app.infrastructure.external.nlm_clinical_tables_client import NlmClinicalTablesClient

PUBLIC_URL = "https://contoh.id/"


# --- wiring seams -----------------------------------------------------------
def build_telegram(repo, bot):
    return ManageTelegramNotificationsUseCase(repo, bot, "123456:TOKEN", public_web_url=PUBLIC_URL)


def build_dispatch(db, bot):
    return DispatchConsultationNotificationsUseCase(db, None, bot, None, public_web_url=PUBLIC_URL)


def build_suggest():
    return SuggestMedicalTermsUseCase(None, NlmClinicalTablesClient())


# --- fakes ------------------------------------------------------------------
class FakeRepo:
    def __init__(self):
        self.profiles = {
            "u-1": {
                "id": "u-1", "timezone": "Asia/Jakarta", "telegram_chat_id": 777,
                "telegram_notifications_enabled": True,
            }
        }
        self.reminders = {}
        self.dispatches = set()

    async def get_profile(self, user_id):
        return self.profiles.get(user_id)

    async def list_telegram_enabled_profiles(self):
        return list(self.profiles.values())

    async def list_active_reminders_for_patient(self, patient_id):
        return self.reminders.get(patient_id, [])

    async def has_dispatch_record(self, reminder_id, scheduled_date, scheduled_time):
        return (reminder_id, scheduled_date, scheduled_time) in self.dispatches

    async def record_dispatch(self, **kwargs):
        self.dispatches.add((kwargs["reminder_id"], kwargs["scheduled_date"], kwargs["scheduled_time"]))


class FakeBot:
    is_configured = True

    def __init__(self):
        self.sent = []

    async def send_message(self, chat_id, text, parse_mode="HTML", **kwargs):
        self.sent.append(text)
        return {"ok": True, "message_id": 1}


@pytest.mark.asyncio
async def test_telegram_links_use_public_web_url_without_double_slash():
    repo, bot = FakeRepo(), FakeBot()
    repo.reminders["u-1"] = [{
        "id": "rem-1", "patient_id": "u-1", "title": "Metformin", "reminder_type": "medication",
        "dosage_instructions": "", "scheduled_times": ["08:00"], "start_date": "2026-11-01",
        "end_date": "2026-12-31", "is_active": True,
    }]
    uc = build_telegram(repo, bot)
    await uc.send_community_notification("u-1", "Judul", "Penulis")
    await uc.send_system_engagement_notification("u-1", "Halo", "Pesan")
    await uc.dispatch_due_reminders(
        now_utc=datetime(2026, 11, 28, 1, 2, tzinfo=timezone.utc), window_minutes=5
    )
    assert 'href="https://contoh.id/komunitas"' in bot.sent[0]
    assert 'href="https://contoh.id/app"' in bot.sent[1]
    assert 'href="https://contoh.id/app/pengingat"' in bot.sent[2]


class FakeDb:
    async def get(self, table, params):
        if table == "doctor_slots":
            return [{"id": "s1", "starts_at": "2026-11-28T02:00:00Z"}]
        if table == "consultation_appointments":
            return [{"id": "apt-1", "slot_id": "s1", "patient_id": "p1", "doctor_id": "d1", "note": None}]
        if table == "profiles":
            return [{"id": "p1", "timezone": "Asia/Jakarta", "telegram_chat_id": 11,
                     "telegram_notifications_enabled": True, "web_notifications_enabled": False}]
        return []

    async def rpc(self, name, payload):
        return True

    async def patch(self, table, params, body):
        return None


@pytest.mark.asyncio
async def test_consultation_dispatch_link_uses_public_web_url():
    bot = FakeBot()
    uc = build_dispatch(FakeDb(), bot)
    result = await uc.dispatch_due(now_utc=datetime(2026, 11, 28, 1, 0, tzinfo=timezone.utc))
    assert result["sent"] == 1
    assert 'href="https://contoh.id/app/konsultasi/apt-1"' in bot.sent[0]


class _Resp:
    def __init__(self, payload, status_code=200):
        self._payload, self.status_code = payload, status_code

    def json(self):
        return self._payload


def _http_client(response=None, error=None):
    class Client:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return None

        async def get(self, url, params=None):
            if error:
                raise error
            return response

    return Client


@pytest.mark.asyncio
async def test_suggest_returns_local_only_when_nlm_fails():
    with patch(
        "app.infrastructure.external.nlm_clinical_tables_client.httpx.AsyncClient",
        _http_client(error=RuntimeError("down")),
    ):
        result = await build_suggest().suggest("condition", "asma")
    assert result == ["Asma"]


@pytest.mark.asyncio
async def test_suggest_merges_nlm_results():
    payload = [2, ["a", "b"], None, [["Asma bronkial"], ["Asma"], ["Asthma"]]]
    with patch(
        "app.infrastructure.external.nlm_clinical_tables_client.httpx.AsyncClient",
        _http_client(response=_Resp(payload)),
    ):
        result = await build_suggest().suggest("condition", "asma")
    assert result == ["Asma", "Asma bronkial", "Asthma"]
