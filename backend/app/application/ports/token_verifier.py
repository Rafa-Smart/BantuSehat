"""Token verifier port for presentation security dependencies."""

from typing import Protocol


class TokenVerifier(Protocol):
    async def verify(self, token: str) -> str: ...
    async def verify_recent_authentication(self, token: str, max_age_seconds: int = 300) -> str: ...
