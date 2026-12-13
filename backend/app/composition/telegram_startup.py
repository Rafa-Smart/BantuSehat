"""Startup composition: Telegram bot identity audit run once when the app starts."""

import logging

from app.infrastructure.notifications.telegram_bot_client import TelegramBotClient

logger = logging.getLogger("healty.startup")


async def verify_telegram_bot_on_startup(settings) -> None:
    """Audit konfigurasi bot tanpa mencatat atau mengekspos token rahasia."""
    token = (settings.TELEGRAM_BOT_TOKEN or "").strip()
    expected_username = (settings.TELEGRAM_BOT_USERNAME or "BantuSehatBot").lstrip("@")
    if not token:
        logger.warning("Telegram bot startup check: token_not_configured")
        return
    identity = await TelegramBotClient(token, timeout_seconds=5.0).get_identity()
    if not identity.get("ok"):
        logger.error(
            "Telegram bot startup check failed: code=%s expected=@%s",
            identity.get("error_code") or "unknown",
            expected_username,
        )
        return
    actual_username = str(identity.get("username") or "").lstrip("@")
    if actual_username.casefold() != expected_username.casefold():
        logger.error(
            "Telegram bot startup check mismatch: expected=@%s actual=@%s",
            expected_username,
            actual_username or "unknown",
        )
        return
    logger.info("Telegram bot startup check passed: @%s", actual_username)
    if settings.TELEGRAM_WEBHOOK_SECRET_TOKEN:
        registered = await TelegramBotClient(token, timeout_seconds=8.0).set_webhook(
            settings.TELEGRAM_WEBHOOK_PUBLIC_URL,
            settings.TELEGRAM_WEBHOOK_SECRET_TOKEN,
        )
        logger.info("Telegram webhook registration: %s", "ok" if registered else "failed")
