"""Validation helpers for Supabase server credentials."""

import base64
import json
from urllib.parse import urlparse

# Penanda klaim `iss` pada kunci JWT Supabase lokal (docker compose). Kunci ini
# publik di repositori, jadi backend produksi wajib menolaknya.
LOCAL_DEV_ISSUER = "bantusehat-local-dev"
# Host Supabase lokal: laptop sendiri atau gateway di jaringan docker compose.
LOCAL_DEV_HOSTS = frozenset({"localhost", "127.0.0.1", "supabase-gateway"})


def _jwt_claims(key: str) -> dict | None:
    parts = key.split(".")
    if len(parts) != 3 or not all(parts):
        return None
    try:
        payload = parts[1]
        payload += "=" * (-len(payload) % 4)
        claims = json.loads(base64.urlsafe_b64decode(payload.encode("ascii")))
    except (ValueError, UnicodeError, json.JSONDecodeError):
        return None
    return claims if isinstance(claims, dict) else None


# Kunci enkripsi publik milik docker-compose.yml (database lokal). Tes menjaga keduanya sama.
LOCAL_DEV_DATA_KEY = "pemHhs13OTqWvqqiw4QVuXUE6tZn_o4AcESHtit789w="


def uses_local_dev_data_key(single: str, keyring_json: str) -> bool:
    """True bila kunci enkripsi (tunggal "kid:b64"/"b64" atau keyring JSON) memuat kunci lokal publik."""
    values = [single.split(":", 1)[-1].strip()] if single and single.strip() else []
    if keyring_json and keyring_json.strip():
        try:
            parsed = json.loads(keyring_json)
        except ValueError:
            parsed = {}
        if isinstance(parsed, dict):
            values += [str(v).strip() for v in parsed.values()]
    return LOCAL_DEV_DATA_KEY in values


def is_local_dev_key(value: str) -> bool:
    """True bila kunci adalah JWT Supabase lokal yang ikut di-commit."""
    if not isinstance(value, str) or not value.strip().startswith("eyJ"):
        return False
    claims = _jwt_claims(value.strip())
    return bool(claims) and claims.get("iss") == LOCAL_DEV_ISSUER


def is_allowed_supabase_target(url: str, service_key: str) -> bool:
    """Boleh mengirim service key ke URL ini?

    Cloud: wajib https://<ref>.supabase.co. Lokal (http/https ke localhost atau
    gateway compose) hanya diizinkan bersama kunci dev lokal, sehingga kunci
    produksi asli tidak pernah terkirim ke host lokal atau lewat HTTP.
    """
    try:
        parsed = urlparse((url or "").strip())
        host = (parsed.hostname or "").lower()
        port = parsed.port
    except ValueError:
        return False
    if parsed.username is not None or parsed.password is not None or not host:
        return False
    if parsed.scheme == "https" and host.endswith(".supabase.co") and port in (None, 443):
        return True
    return parsed.scheme in ("http", "https") and host in LOCAL_DEV_HOSTS and is_local_dev_key(service_key)


def is_service_key(value: str) -> bool:
    """Accept a Supabase secret API key or a legacy service_role JWT.

    This is only a local configuration check, not JWT authentication. Supabase
    still verifies the key on every request and the readiness RPC proves that
    the configured credential can perform the required server operation.
    """
    if not isinstance(value, str) or not value.strip():
        return False
    key = value.strip()
    if key.startswith("sb_secret_"):
        return len(key) > len("sb_secret_")
    if not key.startswith("eyJ"):
        return False
    claims = _jwt_claims(key)
    return bool(claims) and claims.get("role") == "service_role"
