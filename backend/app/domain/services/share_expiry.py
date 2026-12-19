"""Expiry rule shared by every public SOAP sharing link."""

from datetime import datetime, timezone
from typing import Any, Mapping, Optional


def is_share_expired(row: Mapping[str, Any], now: Optional[datetime] = None) -> bool:
    """Return True when a share row carries an ``expires_at`` that has passed.

    Rows without ``expires_at`` predate expiry support and stay valid until
    revoked. A malformed value fails closed, so a corrupt row is never served.
    """
    raw = row.get("expires_at")
    if not raw:
        return False
    try:
        expires_at = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
    except ValueError:
        return True
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    return expires_at <= (now or datetime.now(timezone.utc))
