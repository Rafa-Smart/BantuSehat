"""Shared guard for scheduler-only endpoints that authenticate with X-Cron-Secret."""

import hmac
from typing import Optional

from fastapi import HTTPException, status


def cron_secret_matches(provided: Optional[str], expected: Optional[str]) -> bool:
    """True only when a non-empty secret matches, compared in constant time."""
    if not isinstance(provided, str) or not isinstance(expected, str):
        return False
    expected_clean = expected.strip()
    provided_clean = provided.strip()
    if not expected_clean or not provided_clean:
        return False
    return hmac.compare_digest(expected_clean, provided_clean)


def require_cron_secret(provided: Optional[str], expected: Optional[str]) -> None:
    """Reject the request unless the scheduler secret matches."""
    if not cron_secret_matches(provided, expected):
        raise _forbidden()


def _forbidden() -> HTTPException:
    return HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cron secret tidak valid.")
