import base64
import binascii
import json
import time
from uuid import UUID
import httpx


class InvalidAccessToken(Exception):
    pass


class AuthUnavailable(Exception):
    pass


class RecentAuthenticationRequired(Exception):
    pass


class SupabaseTokenVerifier:
    """Validate with Auth, never trust an unverified JWT payload or a client ID."""
    def __init__(self, base_url: str, public_key: str):
        self.base_url = base_url.rstrip("/")
        self.public_key = public_key

    async def verify(self, token: str) -> str:
        if not self.base_url or not self.public_key:
            raise AuthUnavailable()
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                response = await client.get(f"{self.base_url}/auth/v1/user", headers={
                    "apikey": self.public_key, "Authorization": f"Bearer {token}",
                })
            if response.status_code in (401, 403):
                raise InvalidAccessToken()
            response.raise_for_status()
            return str(UUID(response.json()["id"]))
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            raise AuthUnavailable() from None

    async def verify_recent_authentication(
        self, token: str, *, max_age_seconds: int = 300, now: float | None = None
    ) -> str:
        """Verify the token with Auth, then require a recent interactive AMR event."""
        user_id = await self.verify(token)
        try:
            parts = token.split(".")
            if len(parts) != 3:
                raise ValueError
            payload = parts[1]
            payload += "=" * (-len(payload) % 4)
            claims = json.loads(base64.urlsafe_b64decode(payload).decode("utf-8"))
            if str(UUID(claims["sub"])) != user_id:
                raise ValueError
            auth_methods = claims.get("amr")
            if not isinstance(auth_methods, list):
                raise ValueError
            current_time = time.time() if now is None else now
            allowed_methods = {"password", "oauth", "otp", "totp", "magiclink"}
            recent = any(
                isinstance(item, dict)
                and item.get("method") in allowed_methods
                and isinstance(item.get("timestamp"), (int, float))
                and not isinstance(item.get("timestamp"), bool)
                and 0 <= current_time - item["timestamp"] <= max_age_seconds
                for item in auth_methods
            )
            if not recent:
                raise ValueError
            return user_id
        except (ValueError, TypeError, KeyError, UnicodeDecodeError,
                json.JSONDecodeError, binascii.Error):
            raise RecentAuthenticationRequired() from None
