"""Small Daily REST adapter. The API key never leaves the backend."""

import logging
from urllib.parse import urlparse
import httpx

from app.application.ports.video_gateway import VideoUnavailable

logger = logging.getLogger(__name__)


class DailyClient:
    def __init__(self, api_key: str):
        self.api_key = api_key.strip()
        self.base_url = "https://api.daily.co/v1"

    async def _request(self, method: str, path: str, payload: dict | None = None) -> dict:
        if not self.api_key:
            raise VideoUnavailable("Video konsultasi belum dikonfigurasi.")
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                response = await client.request(
                    method, f"{self.base_url}{path}",
                    headers={"Authorization": f"Bearer {self.api_key}"}, json=payload,
                )
                response.raise_for_status()
                return response.json()
        except httpx.HTTPStatusError as exc:
            logger.warning("Daily API %s failed (%s)", method, exc.response.status_code)
            raise
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("Daily API %s %s transport error: %s", method, path, type(exc).__name__)
            raise VideoUnavailable("Layanan video belum merespons. Coba kembali nanti.") from exc

    async def ensure_room(self, name: str, start_epoch: int, end_epoch: int) -> str:
        payload = {
            "name": name, "privacy": "private",
            "properties": {
                "nbf": start_epoch - 300, "exp": end_epoch,
                "max_participants": 2, "eject_at_room_exp": True,
                "enable_prejoin_ui": True,
                "enable_chat": False, "enable_screenshare": False,
                "enable_knocking": False, "enforce_unique_user_ids": True,
            },
        }
        try:
            room = await self._request("POST", "/rooms", payload)
        except httpx.HTTPStatusError as exc:
            body_text = (exc.response.text or "").lower()
            already_exists = exc.response.status_code == 409 or (
                exc.response.status_code == 400 and "already exists" in body_text
            )
            if not already_exists:
                raise VideoUnavailable("Ruang video gagal dibuat.") from exc
            try:
                room = await self._request("GET", f"/rooms/{name}")
            except httpx.HTTPError as lookup_exc:
                raise VideoUnavailable("Ruang video gagal diperiksa.") from lookup_exc
        # Daily accepts `properties` on create but returns them under `config`.
        properties = room.get("config")
        if (room.get("name") != name or room.get("privacy") != "private"
                or not isinstance(properties, dict)
                or properties.get("max_participants") != 2
                or properties.get("exp") != end_epoch):
            raise VideoUnavailable("Konfigurasi ruang video tidak sesuai janji.")
        url = room.get("url")
        try:
            parsed = urlparse(url) if isinstance(url, str) else None
        except ValueError as exc:
            raise VideoUnavailable("Alamat ruang video tidak valid.") from exc
        if (not parsed or parsed.scheme != "https" or not parsed.hostname
                or not parsed.hostname.endswith(".daily.co") or parsed.path != f"/{name}"
                or parsed.username is not None or parsed.password is not None):
            raise VideoUnavailable("Alamat ruang video tidak valid.")
        return url

    async def token(self, name: str, user_id: str, display_name: str,
                    start_epoch: int, end_epoch: int) -> str:
        payload = {"properties": {
            "room_name": name, "user_id": user_id, "user_name": display_name[:80],
            "nbf": start_epoch - 300, "exp": end_epoch,
            "eject_at_token_exp": True, "is_owner": False,
            "enable_recording_ui": False, "enable_screenshare": False,
            "auto_start_transcription": False,
        }}
        try:
            result = await self._request("POST", "/meeting-tokens", payload)
        except httpx.HTTPStatusError as exc:
            raise VideoUnavailable("Token video gagal dibuat.") from exc
        token = result.get("token")
        if not isinstance(token, str) or not token:
            raise VideoUnavailable("Token video tidak tersedia.")
        return token

    async def close_room(self, name: str, participant_ids: list[str]) -> None:
        try:
            await self._request("POST", f"/rooms/{name}/eject", {
                "user_ids": participant_ids, "ban": True,
            })
        except (httpx.HTTPError, VideoUnavailable):
            # A room with nobody inside can still be removed before a token is reused.
            logger.info("Daily did not acknowledge participant ejection.")
        try:
            await self._request("DELETE", f"/rooms/{name}")
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code != 404:
                raise VideoUnavailable("Ruang video belum dapat ditutup.") from exc
