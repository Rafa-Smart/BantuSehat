"""Characterization of the Telegram startup check log messages."""

import logging
from types import SimpleNamespace
from unittest.mock import patch

import pytest

from app.composition.telegram_startup import verify_telegram_bot_on_startup

LOGGER = "healty.startup"


def make_settings(token="123:T", username="BantuSehatBot", secret="", url="https://x.id/hook"):
    return SimpleNamespace(
        TELEGRAM_BOT_TOKEN=token,
        TELEGRAM_BOT_USERNAME=username,
        TELEGRAM_WEBHOOK_SECRET_TOKEN=secret,
        TELEGRAM_WEBHOOK_PUBLIC_URL=url,
    )


def fake_client(identity=None, webhook_ok=True):
    calls = []

    class FakeClient:
        def __init__(self, token, timeout_seconds):
            calls.append(("init", token, timeout_seconds))

        async def get_identity(self):
            return identity

        async def set_webhook(self, url, secret):
            calls.append(("set_webhook", url, secret))
            return webhook_ok

    return FakeClient, calls


async def run(settings, client_cls, caplog):
    caplog.set_level(logging.DEBUG, logger=LOGGER)
    with patch("app.composition.telegram_startup.TelegramBotClient", client_cls):
        await verify_telegram_bot_on_startup(settings)
    return [(r.levelname, r.getMessage()) for r in caplog.records if r.name == LOGGER]


@pytest.mark.asyncio
async def test_token_missing(caplog):
    cls, calls = fake_client()
    records = await run(make_settings(token="  "), cls, caplog)
    assert records == [("WARNING", "Telegram bot startup check: token_not_configured")]
    assert calls == []


@pytest.mark.asyncio
async def test_identity_failure(caplog):
    cls, _ = fake_client(identity={"ok": False, "error_code": "invalid_token"})
    records = await run(make_settings(username="@BantuSehatBot"), cls, caplog)
    assert records == [
        ("ERROR", "Telegram bot startup check failed: code=invalid_token expected=@BantuSehatBot")
    ]


@pytest.mark.asyncio
async def test_identity_failure_without_code(caplog):
    cls, _ = fake_client(identity={"ok": False})
    records = await run(make_settings(username=""), cls, caplog)
    assert records == [
        ("ERROR", "Telegram bot startup check failed: code=unknown expected=@BantuSehatBot")
    ]


@pytest.mark.asyncio
async def test_username_mismatch(caplog):
    cls, _ = fake_client(identity={"ok": True, "username": "BotLain"})
    records = await run(make_settings(), cls, caplog)
    assert records == [
        ("ERROR", "Telegram bot startup check mismatch: expected=@BantuSehatBot actual=@BotLain")
    ]


@pytest.mark.asyncio
async def test_success_without_webhook_secret(caplog):
    cls, calls = fake_client(identity={"ok": True, "username": "bantusehatbot"})
    records = await run(make_settings(), cls, caplog)
    assert records == [("INFO", "Telegram bot startup check passed: @bantusehatbot")]
    assert [c[0] for c in calls] == ["init"]


@pytest.mark.asyncio
@pytest.mark.parametrize("webhook_ok,expected", [(True, "ok"), (False, "failed")])
async def test_success_with_webhook_registration(caplog, webhook_ok, expected):
    cls, calls = fake_client(identity={"ok": True, "username": "BantuSehatBot"}, webhook_ok=webhook_ok)
    records = await run(make_settings(secret="s3cret"), cls, caplog)
    assert records == [
        ("INFO", "Telegram bot startup check passed: @BantuSehatBot"),
        ("INFO", f"Telegram webhook registration: {expected}"),
    ]
    assert ("set_webhook", "https://x.id/hook", "s3cret") in calls
    assert ("init", "123:T", 8.0) in calls
