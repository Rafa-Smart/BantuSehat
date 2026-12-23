"""Verifikasi nomor HP lewat Telegram Share Contact (tanpa OTP).

Telegram sendiri memastikan nomor pada kontak yang dibagikan. Nomor hanya diterima bila
pengirim membagikan kontak miliknya sendiri (`contact.user_id == from.id`) dan chat itu
sudah tertaut ke akun BantuSehat.
"""

import re
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from app.application.ports.telegram_bot_gateway import TelegramBotGateway
from app.application.ports.telegram_profile_repository import TelegramProfileRepository

_NOT_OWN_TEXT = (
    "⚠️ Bagikan <b>kontak Anda sendiri</b> dengan tombol Verifikasi nomor, "
    "bukan kontak orang lain."
)
_NOT_LINKED_TEXT = "⚠️ Hubungkan akun Telegram ke BantuSehat dulu dari aplikasi."
_INVALID_TEXT = "⚠️ Nomor pada kontak tidak valid. Gunakan nomor HP Indonesia."
_TAKEN_TEXT = "⚠️ Nomor ini sudah terverifikasi untuk akun BantuSehat lain."
_OK_TEXT = "✅ Nomor HP Anda terverifikasi dan terhubung dengan pengingat Telegram."
# Tombol Telegram yang meminta kontak pengguna sendiri (request_contact).
CONTACT_REQUEST_KEYBOARD: Dict[str, Any] = {
    "keyboard": [[{"text": "📱 Verifikasi nomor", "request_contact": True}]],
    "resize_keyboard": True,
    "one_time_keyboard": True,
}


def canonical_id_phone(raw: str) -> Optional[str]:
    """Ubah nomor Indonesia ke bentuk `62XXXXXXXX` (digit saja). None bila tidak valid."""
    digits = re.sub(r"\D+", "", raw or "")
    if digits.startswith("0") and len(digits) >= 9:
        digits = "62" + digits[1:]
    if not digits.startswith("62") or not 10 <= len(digits) <= 15:
        return None
    return digits


async def verify_shared_contact(
    *,
    repo: TelegramProfileRepository,
    bot: TelegramBotGateway,
    chat_id: int,
    sender_id: Optional[int],
    contact: Dict[str, Any],
) -> Dict[str, Any]:
    if sender_id is None or contact.get("user_id") != sender_id:
        await bot.send_message(chat_id=chat_id, text=_NOT_OWN_TEXT)
        return {"ok": False, "reason": "not_own_contact"}

    profile = await repo.get_profile_by_chat(chat_id)
    if not profile:
        await bot.send_message(chat_id=chat_id, text=_NOT_LINKED_TEXT)
        return {"ok": False, "reason": "not_linked"}

    phone = canonical_id_phone(str(contact.get("phone_number") or ""))
    if phone is None:
        await bot.send_message(chat_id=chat_id, text=_INVALID_TEXT)
        return {"ok": False, "reason": "invalid_phone"}

    now_iso = datetime.now(timezone.utc).isoformat()
    try:
        await repo.update_profile(profile["id"], {
            "phone_number": "0" + phone[2:],
            "telegram_verified_phone": phone,
            "updated_at": now_iso,
        })
    except Exception:
        # Indeks unik menolak nomor yang sudah dipakai akun lain.
        await bot.send_message(chat_id=chat_id, text=_TAKEN_TEXT)
        return {"ok": False, "reason": "phone_taken"}

    await bot.send_message(chat_id=chat_id, text=_OK_TEXT)
    return {"ok": True, "user_id": profile["id"]}
