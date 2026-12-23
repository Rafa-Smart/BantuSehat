"""Alur tautan Telegram via deep link `/start link_<token>` (tanpa browser)."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

from app.application.ports.telegram_bot_gateway import TelegramBotGateway
from app.application.ports.telegram_link_token_store import TelegramLinkTokenStore
from app.application.ports.telegram_profile_repository import TelegramProfileRepository
from app.application.use_cases.telegram.telegram_contact_verification import CONTACT_REQUEST_KEYBOARD
from app.application.use_cases.telegram.telegram_linking import linked_profile_fields
from app.application.use_cases.telegram.telegram_messages import build_welcome_text
from app.domain.services.telegram_link_token_policy import (
    TOKEN_TTL_SECONDS,
    hash_token,
    new_token,
    parse_start_argument,
)

_INVALID_TEXT = (
    "⚠️ Tautan sudah tidak berlaku (kedaluwarsa atau sudah dipakai). "
    "Buka BantuSehat lalu tekan \"Hubungkan Telegram\" lagi."
)
_TAKEN_TEXT = "⚠️ Akun Telegram ini sudah tertaut ke akun BantuSehat lain. Putuskan tautan lama dulu."


async def create_link_token(
    store: TelegramLinkTokenStore, user_id: str, bot_username: str
) -> Dict[str, Any]:
    raw, token_hash = new_token()
    expires_at = (datetime.now(timezone.utc) + timedelta(seconds=TOKEN_TTL_SECONDS)).isoformat()
    await store.create(token_hash, user_id, expires_at)
    start = f"link_{raw}"
    return {
        "deep_link": f"https://t.me/{bot_username}?start={start}",
        "app_link": f"tg://resolve?domain={bot_username}&start={start}",
        "expires_in": TOKEN_TTL_SECONDS,
    }


async def bind_link_start_command(
    *,
    store: TelegramLinkTokenStore,
    repo: TelegramProfileRepository,
    bot: TelegramBotGateway,
    bot_username: str,
    start_arg: str,
    chat_id: int,
    username: Optional[str],
    first_name: Optional[str],
) -> Dict[str, Any]:
    raw = parse_start_argument(start_arg)
    now_iso = datetime.now(timezone.utc).isoformat()
    user_id = await store.consume(hash_token(raw), now_iso) if raw else None
    if user_id is None:
        await bot.send_message(chat_id=chat_id, text=_INVALID_TEXT)
        return {"ok": False, "reason": "invalid_or_expired"}

    existing = await repo.get_profile_by_chat(chat_id)
    if existing and existing.get("id") != user_id:
        await bot.send_message(chat_id=chat_id, text=_TAKEN_TEXT)
        return {"ok": False, "reason": "chat_already_linked"}

    await repo.update_profile(user_id, linked_profile_fields(chat_id, username, first_name, now_iso))
    await bot.send_message(
        chat_id=chat_id,
        text=build_welcome_text(first_name, username, bot_username),
        reply_markup=CONTACT_REQUEST_KEYBOARD,
    )
    return {"ok": True, "user_id": user_id}
