"""Pure helpers for Telegram account status and Login Widget linking (no I/O)."""

from typing import Any, Dict, Optional


def serialize_status(
    profile: Optional[Dict[str, Any]],
    bot_identity: Optional[Dict[str, Any]],
    bot_username: str,
    bot_configured: bool,
) -> Dict[str, Any]:
    p = profile or {}
    phone = p.get("phone_number") or None
    chat_id = p.get("telegram_chat_id")
    is_linked = chat_id is not None
    identity = bot_identity or {}
    actual_username = str(identity.get("username") or "").lstrip("@")
    identity_checked = bool(identity)
    identity_matches = bool(
        identity.get("ok")
        and actual_username
        and actual_username.casefold() == bot_username.casefold()
    )
    if identity.get("ok"):
        identity_valid: Optional[bool] = identity_matches
    elif identity.get("error_code") in {"invalid_token", "not_configured"}:
        identity_valid = False
    else:
        identity_valid = None
    return {
        "phone_number": phone,
        "has_phone_number": bool(phone),
        "timezone": p.get("timezone") or "Asia/Jakarta",
        "bot_username": bot_username,
        "bot_configured": bot_configured,
        "bot_identity_checked": identity_checked,
        "bot_identity_valid": identity_valid if identity_checked else None,
        "bot_identity_error": identity.get("error_code") if identity_checked else None,
        "is_linked": is_linked,
        "telegram_username": p.get("telegram_username"),
        "telegram_first_name": p.get("telegram_first_name"),
        "telegram_notifications_enabled": bool(p.get("telegram_notifications_enabled")) and is_linked,
        "telegram_linked_at": p.get("telegram_linked_at"),
    }


def ensure_bot_identity(identity: Dict[str, Any], bot_username: str) -> None:
    """Raise when the configured token is revoked or belongs to another bot."""
    if identity.get("error_code") == "invalid_token":
        raise RuntimeError(
            "Token bot Telegram di server sudah tidak valid atau telah dicabut. "
            "Perbarui TELEGRAM_BOT_TOKEN untuk @"
            f"{bot_username}, lalu restart backend."
        )
    if identity.get("ok"):
        actual_username = str(identity.get("username") or "").lstrip("@")
        if not actual_username or actual_username.casefold() != bot_username.casefold():
            raise RuntimeError(
                "Konfigurasi bot Telegram tidak cocok: TELEGRAM_BOT_TOKEN bukan milik @"
                f"{bot_username}. Perbarui token bot yang benar di server."
            )


def raise_for_login_error(validation_error: Optional[str], bot_username: str) -> None:
    if validation_error == "expired":
        raise PermissionError(
            "Login Telegram sudah kedaluwarsa. Muat ulang halaman lalu klik Login with Telegram kembali."
        )
    if validation_error:
        raise PermissionError(
            "Tanda tangan Telegram Login tidak cocok dengan bot yang dikonfigurasi. "
            f"Pastikan token terbaru untuk @{bot_username} terpasang di backend."
        )


def linked_profile_fields(chat_id: int, username: Any, first_name: Any, now_iso: str) -> Dict[str, Any]:
    return {
        "telegram_chat_id": chat_id,
        "telegram_username": username,
        "telegram_first_name": first_name,
        "telegram_notifications_enabled": True,
        "telegram_linked_at": now_iso,
        "updated_at": now_iso,
    }
