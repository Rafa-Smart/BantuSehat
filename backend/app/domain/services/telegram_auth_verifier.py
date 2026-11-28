import hashlib
import hmac
import re
import time
from typing import Any, Dict, Optional

ALLOWED_INDONESIA_TIMEZONES = frozenset(
    {"Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura", "UTC"}
)

_PHONE_CLEAN_RE = re.compile(r"[\s\-\(\)\.]+")
_E164_RE = re.compile(r"^\+[1-9][0-9]{8,14}$")


def normalize_indonesia_phone(raw: str) -> str:
    """Validasi dan normalisasi nomor HP ke format E.164 (+628...)."""
    if not isinstance(raw, str):
        raise ValueError("Nomor HP harus berupa teks.")
    cleaned = _PHONE_CLEAN_RE.sub("", raw.strip())
    if not cleaned:
        raise ValueError("Nomor HP wajib diisi.")
    if cleaned.startswith("00"):
        cleaned = "+" + cleaned[2:]
    elif cleaned.startswith("0"):
        cleaned = "+62" + cleaned[1:]
    elif cleaned.startswith("62"):
        cleaned = "+" + cleaned
    elif cleaned.startswith("8"):
        cleaned = "+62" + cleaned

    if not _E164_RE.match(cleaned):
        raise ValueError(
            "Format nomor HP tidak valid. Gunakan format Indonesia seperti 08123456789 atau +628123456789."
        )
    return cleaned


def normalize_timezone(raw: Optional[str]) -> str:
    tz = (raw or "Asia/Jakarta").strip()
    if tz not in ALLOWED_INDONESIA_TIMEZONES:
        raise ValueError("Zona waktu tidak didukung. Pilih Asia/Jakarta (WIB), Asia/Makassar (WITA), atau Asia/Jayapura (WIT).")
    return tz


def build_telegram_data_check_string(payload: Dict[str, Any]) -> str:
    """Bangun data_check_string alfabetis sesuai spesifikasi resmi Telegram Login Widget."""
    pairs = []
    for key in sorted(payload.keys()):
        if key == "hash":
            continue
        val = payload[key]
        if val is None or val == "":
            continue
        pairs.append(f"{key}={val}")
    return "\n".join(pairs)


def verify_telegram_login_payload(
    payload: Dict[str, Any],
    bot_token: str,
    *,
    now_ts: Optional[int] = None,
    max_age_seconds: int = 900,
) -> bool:
    """
    Verifikasi tanda tangan HMAC-SHA256 dari Telegram Login Widget.
    Menggunakan secret_key = SHA256(bot_token) dan perbandingan constant-time.
    """
    if not bot_token or not payload:
        return False

    received_hash = payload.get("hash")
    auth_date_raw = payload.get("auth_date")
    user_id_raw = payload.get("id")
    if not isinstance(received_hash, str) or not received_hash:
        return False
    if auth_date_raw is None or user_id_raw is None:
        return False

    try:
        auth_date = int(auth_date_raw)
        user_id = int(user_id_raw)
    except (TypeError, ValueError):
        return False
    if user_id <= 0:
        return False

    current_ts = int(time.time()) if now_ts is None else int(now_ts)
    if auth_date > current_ts + 120:
        return False
    if (current_ts - auth_date) > max_age_seconds:
        return False

    data_check_string = build_telegram_data_check_string(payload)
    if not data_check_string:
        return False

    secret_key = hashlib.sha256(bot_token.encode("utf-8")).digest()
    expected_hash = hmac.new(
        secret_key,
        data_check_string.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()

    return hmac.compare_digest(expected_hash.lower(), received_hash.strip().lower())
