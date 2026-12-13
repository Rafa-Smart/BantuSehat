import hashlib
import hmac
import time
from datetime import datetime, timezone
import pytest
from fastapi.testclient import TestClient

from app.domain.services.telegram_auth_verifier import (
    build_telegram_data_check_string,
    get_telegram_login_validation_error,
    normalize_indonesia_phone,
    normalize_timezone,
    verify_telegram_login_payload,
)
from app.application.use_cases.manage_telegram_notifications import (
    ManageTelegramNotificationsUseCase,
)
from app.core.config import get_settings
from app.main import app


TEST_BOT_TOKEN = "123456789:TEST_TOKEN_SECRET_ONLY_FOR_UNIT_TESTS"


def _sign_widget_payload(payload: dict, bot_token: str = TEST_BOT_TOKEN) -> dict:
    signed = dict(payload)
    check_str = build_telegram_data_check_string(signed)
    secret_key = hashlib.sha256(bot_token.encode("utf-8")).digest()
    signed["hash"] = hmac.new(
        secret_key, check_str.encode("utf-8"), hashlib.sha256
    ).hexdigest()
    return signed


class _FakeTelegramRepo:
    def __init__(self):
        self.profiles = {}
        self.reminders = {}
        self.dispatches = set()
        self.recorded = []

    async def get_profile(self, user_id: str):
        return self.profiles.get(user_id)

    async def update_profile(self, user_id: str, fields: dict):
        current = dict(self.profiles.get(user_id) or {"id": user_id, "timezone": "Asia/Jakarta"})
        current.update(fields)
        self.profiles[user_id] = current
        return current

    async def list_telegram_enabled_profiles(self):
        return [
            p
            for p in self.profiles.values()
            if p.get("telegram_notifications_enabled") and p.get("telegram_chat_id") is not None
        ]

    async def list_active_reminders_for_patient(self, patient_id: str):
        return [r for r in self.reminders.get(patient_id, []) if r.get("is_active", True)]

    async def has_dispatch_record(self, reminder_id: str, scheduled_date: str, scheduled_time: str) -> bool:
        return (reminder_id, scheduled_date, scheduled_time) in self.dispatches

    async def record_dispatch(self, **kwargs):
        self.dispatches.add((kwargs["reminder_id"], kwargs["scheduled_date"], kwargs["scheduled_time"]))
        self.recorded.append(kwargs)


class _FakeBotClient:
    def __init__(self, should_succeed: bool = True, username: str = "BantuSehatBot"):
        self.is_configured = True
        self.should_succeed = should_succeed
        self.sent_messages = []
        self.username = username

    async def get_identity(self):
        return {"ok": True, "id": 123456789, "username": self.username}

    async def send_message(self, chat_id: int, text: str, parse_mode: str = "HTML"):
        self.sent_messages.append({"chat_id": chat_id, "text": text, "parse_mode": parse_mode})
        if self.should_succeed:
            return {"ok": True, "message_id": 500 + len(self.sent_messages)}
        return {"ok": False, "error": "Forbidden: bot was blocked by the user"}


def test_phone_and_timezone_normalization():
    assert normalize_indonesia_phone("0812-3456-7890") == "+6281234567890"
    assert normalize_indonesia_phone("6281234567890") == "+6281234567890"
    assert normalize_indonesia_phone("+62 812 3456 7890") == "+6281234567890"
    assert normalize_timezone("Asia/Makassar") == "Asia/Makassar"

    with pytest.raises(ValueError):
        normalize_indonesia_phone("123")
    with pytest.raises(ValueError):
        normalize_timezone("Mars/Olympus")


def test_telegram_login_widget_hmac_verification():
    now_ts = int(time.time())
    valid = _sign_widget_payload(
        {
            "id": 99887766,
            "first_name": "Budi",
            "username": "budi_sehat",
            "auth_date": now_ts,
        }
    )
    assert verify_telegram_login_payload(valid, TEST_BOT_TOKEN, now_ts=now_ts) is True

    tampered = dict(valid, id=11111111)
    assert verify_telegram_login_payload(tampered, TEST_BOT_TOKEN, now_ts=now_ts) is False

    expired = _sign_widget_payload(
        {"id": 99887766, "first_name": "Budi", "auth_date": now_ts - 3600}
    )
    assert verify_telegram_login_payload(expired, TEST_BOT_TOKEN, now_ts=now_ts, max_age_seconds=900) is False
    assert get_telegram_login_validation_error(
        expired, TEST_BOT_TOKEN, now_ts=now_ts, max_age_seconds=900
    ) == "expired"


@pytest.mark.asyncio
async def test_link_telegram_rejects_token_for_different_bot():
    repo = _FakeTelegramRepo()
    repo.profiles["user-1"] = {"id": "user-1", "phone_number": "+6281234567890"}
    bot = _FakeBotClient(username="BotYangSalah")
    uc = ManageTelegramNotificationsUseCase(
        repo, bot, TEST_BOT_TOKEN, "BantuSehatBot", public_web_url=get_settings().PUBLIC_WEB_URL
    )
    now_ts = int(time.time())
    payload = _sign_widget_payload({"id": 776655, "first_name": "Siti", "auth_date": now_ts})

    with pytest.raises(RuntimeError, match="bukan milik @BantuSehatBot"):
        await uc.link_telegram("user-1", payload, now_ts=now_ts)


@pytest.mark.asyncio
async def test_link_telegram_does_not_require_saved_phone_number():
    # Telegram Login Widget meminta nomor HP langsung di aplikasi Telegram,
    # sehingga penautan boleh berhasil walau nomor HP belum tersimpan di profil.
    repo = _FakeTelegramRepo()
    bot = _FakeBotClient()
    uc = ManageTelegramNotificationsUseCase(
        repo, bot, TEST_BOT_TOKEN, "BantuSehatBot", public_web_url=get_settings().PUBLIC_WEB_URL
    )

    now_ts = int(time.time())
    payload = _sign_widget_payload({"id": 776655, "first_name": "Siti", "auth_date": now_ts})

    status = await uc.link_telegram("user-1", payload, now_ts=now_ts)
    assert status["is_linked"] is True
    assert status["has_phone_number"] is False

    status_after_phone = await uc.update_phone("user-1", "081234567890", "Asia/Jakarta")
    assert status_after_phone["has_phone_number"] is True
    assert status_after_phone["phone_number"] == "+6281234567890"


@pytest.mark.asyncio
async def test_dispatch_due_reminders_respects_timezone_and_idempotency():
    repo = _FakeTelegramRepo()
    bot = _FakeBotClient()
    uc = ManageTelegramNotificationsUseCase(
        repo, bot, TEST_BOT_TOKEN, "BantuSehatBot", public_web_url=get_settings().PUBLIC_WEB_URL
    )

    await uc.update_phone("user-wib", "081234567890", "Asia/Jakarta")
    now_ts = int(time.time())
    payload = _sign_widget_payload({"id": 445566, "first_name": "Ani", "auth_date": now_ts})
    await uc.link_telegram("user-wib", payload, now_ts=now_ts)
    bot.sent_messages.clear()

    repo.reminders["user-wib"] = [
        {
            "id": "rem-1",
            "patient_id": "user-wib",
            "title": "Metformin 500mg",
            "reminder_type": "medication",
            "dosage_instructions": "1 tablet sesudah makan pagi",
            "scheduled_times": ["08:00", "20:00"],
            "start_date": "2026-11-01",
            "end_date": "2026-12-31",
            "is_active": True,
        }
    ]

    # 01:02 UTC == 08:02 WIB (dalam jendela 5 menit dari 08:00)
    utc_0102 = datetime(2026, 11, 28, 1, 2, tzinfo=timezone.utc)
    res1 = await uc.dispatch_due_reminders(now_utc=utc_0102, window_minutes=5)
    assert res1["sent"] == 1
    assert res1["skipped_duplicate"] == 0
    assert len(bot.sent_messages) == 1
    assert "Metformin 500mg" in bot.sent_messages[0]["text"]

    # Pemanggilan kedua pada menit berikutnya (08:03 WIB) tidak boleh mengirim ganda
    utc_0103 = datetime(2026, 11, 28, 1, 3, tzinfo=timezone.utc)
    res2 = await uc.dispatch_due_reminders(now_utc=utc_0103, window_minutes=5)
    assert res2["sent"] == 0
    assert res2["skipped_duplicate"] == 1
    assert len(bot.sent_messages) == 1


def test_dispatch_due_endpoint_rejects_missing_or_wrong_cron_secret():
    client = TestClient(app)
    resp = client.post("/api/v1/telegram/dispatch-due", headers={"X-Cron-Secret": "wrong-secret"})
    assert resp.status_code == 403


@pytest.mark.asyncio
async def test_community_and_engagement_telegram_notifications():
    repo = _FakeTelegramRepo()
    repo.profiles["u-1"] = {
        "id": "u-1",
        "phone_number": "+6281234567890",
        "timezone": "Asia/Jakarta",
        "telegram_chat_id": 777888,
        "telegram_notifications_enabled": True,
    }
    bot = _FakeBotClient()
    uc = ManageTelegramNotificationsUseCase(
        repo=repo, bot_client=bot, bot_token="123456:TESTTOKEN",
        public_web_url=get_settings().PUBLIC_WEB_URL,
    )

    res_comm = await uc.send_community_notification("u-1", "Tips Merawat Luka", "Dr. Sari")
    res_eng = await uc.send_system_engagement_notification(
        "u-1", "Sudah 2 hari belum cek", "Yuk cek fitur Radar Obat."
    )
    assert res_comm["ok"] is True
    assert res_eng["ok"] is True
    assert "<b>Diskusi Komunitas Baru</b>" in bot.sent_messages[0]["text"]
    assert "Dari : Dr. Sari" in bot.sent_messages[0]["text"]
    assert "Topik : Tips Merawat Luka" in bot.sent_messages[0]["text"]
    assert "<b>Sudah 2 hari belum cek</b>" in bot.sent_messages[1]["text"]
    assert "Yuk cek fitur Radar Obat." in bot.sent_messages[1]["text"]

