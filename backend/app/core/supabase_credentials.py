"""Validation helpers for Supabase server credentials."""

import base64
import json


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

    parts = key.split(".")
    if len(parts) != 3 or not all(parts):
        return False
    try:
        payload = parts[1]
        payload += "=" * (-len(payload) % 4)
        claims = json.loads(base64.urlsafe_b64decode(payload.encode("ascii")))
    except (ValueError, UnicodeError, json.JSONDecodeError):
        return False
    return isinstance(claims, dict) and claims.get("role") == "service_role"
