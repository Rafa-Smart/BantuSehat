"""Aturan token tautan Telegram: acak, hanya hash-nya yang disimpan, berlaku singkat, sekali pakai."""

import hashlib
import re
import secrets
from typing import Optional, Tuple

TOKEN_TTL_SECONDS = 600
LINK_PREFIX = "link_"
_TOKEN_PATTERN = re.compile(r"^[A-Za-z0-9_-]{40,64}$")


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def new_token() -> Tuple[str, str]:
    """Return (token mentah untuk tautan, hash untuk disimpan)."""
    raw = secrets.token_urlsafe(32)
    return raw, hash_token(raw)


def parse_start_argument(start_arg: str) -> Optional[str]:
    """Ambil token mentah dari argumen /start `link_<token>`; None bila bentuknya tidak sah."""
    arg = (start_arg or "").strip()
    if not arg.startswith(LINK_PREFIX):
        return None
    raw = arg[len(LINK_PREFIX):]
    return raw if _TOKEN_PATTERN.match(raw) else None
