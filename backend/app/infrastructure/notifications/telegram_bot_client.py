import logging
import time
from typing import Any, Dict, Optional
import httpx

logger = logging.getLogger("healty.telegram")


class TelegramBotClient:
    """Thin async client untuk Telegram Bot API sendMessage (tanpa dependensi eksternal tambahan)."""

    BASE_API_URL = "https://api.telegram.org"

    def __init__(
        self,
        bot_token: str,
        timeout_seconds: float = 8.0,
        identity_cache_seconds: float = 300.0,
    ):
        self._bot_token = (bot_token or "").strip()
        self._timeout = timeout_seconds
        self._identity_cache_seconds = identity_cache_seconds
        self._identity_cache: Optional[Dict[str, Any]] = None
        self._identity_cache_until = 0.0

    @property
    def is_configured(self) -> bool:
        return bool(self._bot_token)

    async def get_identity(self) -> Dict[str, Any]:
        """Validasi token lewat getMe dan hanya kembalikan metadata bot yang publik."""
        if not self._bot_token:
            return {"ok": False, "error_code": "not_configured"}
        if self._identity_cache is not None and time.monotonic() < self._identity_cache_until:
            return dict(self._identity_cache)

        url = f"{self.BASE_API_URL}/bot{self._bot_token}/getMe"
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                resp = await client.get(url)
                data = resp.json() if resp.content else {}
                if resp.status_code == 200 and data.get("ok"):
                    result = data.get("result") or {}
                    identity = {
                        "ok": True,
                        "id": result.get("id"),
                        "username": result.get("username"),
                    }
                    self._identity_cache = identity
                    self._identity_cache_until = time.monotonic() + self._identity_cache_seconds
                    return dict(identity)
                error_code = "invalid_token" if resp.status_code in {401, 404} else "telegram_rejected"
                logger.error("Telegram getMe gagal (status=%s, code=%s)", resp.status_code, error_code)
                identity = {"ok": False, "error_code": error_code}
                if error_code == "invalid_token":
                    self._identity_cache = identity
                    self._identity_cache_until = time.monotonic() + self._identity_cache_seconds
                return dict(identity)
        except Exception as exc:
            logger.warning("Telegram getMe error jaringan: %s", type(exc).__name__)
            return {"ok": False, "error_code": "network_error"}

    async def send_message(
        self,
        chat_id: int,
        text: str,
        parse_mode: Optional[str] = "HTML",
        reply_markup: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        if not self._bot_token:
            return {"ok": False, "error": "TELEGRAM_BOT_TOKEN belum dikonfigurasi di server."}

        url = f"{self.BASE_API_URL}/bot{self._bot_token}/sendMessage"
        body: Dict[str, Any] = {
            "chat_id": int(chat_id),
            "text": text,
            "disable_web_page_preview": True,
        }
        if parse_mode:
            body["parse_mode"] = parse_mode
        if reply_markup:
            body["reply_markup"] = reply_markup

        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                resp = await client.post(url, json=body)
                data = resp.json() if resp.content else {}
                if resp.status_code == 200 and data.get("ok"):
                    msg_id = (data.get("result") or {}).get("message_id")
                    return {"ok": True, "message_id": msg_id}
                desc = data.get("description") or f"HTTP {resp.status_code}"
                logger.warning("Telegram sendMessage gagal (status=%s): %s", resp.status_code, desc)
                return {"ok": False, "error": str(desc)}
        except Exception as exc:
            logger.warning("Telegram sendMessage error jaringan: %s", type(exc).__name__)
            return {"ok": False, "error": f"Gagal terhubung ke Telegram API ({type(exc).__name__})."}

    async def send_location(
        self,
        chat_id: int,
        latitude: float,
        longitude: float,
    ) -> Dict[str, Any]:
        """Kirim pin lokasi GPS interaktif ke chat Telegram."""
        if not self._bot_token:
            return {"ok": False, "error": "TELEGRAM_BOT_TOKEN belum dikonfigurasi di server."}
        url = f"{self.BASE_API_URL}/bot{self._bot_token}/sendLocation"
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                resp = await client.post(
                    url,
                    json={
                        "chat_id": int(chat_id),
                        "latitude": float(latitude),
                        "longitude": float(longitude),
                    },
                )
                data = resp.json() if resp.content else {}
                if resp.status_code == 200 and data.get("ok"):
                    return {"ok": True, "message_id": (data.get("result") or {}).get("message_id")}
                desc = data.get("description") or f"HTTP {resp.status_code}"
                return {"ok": False, "error": str(desc)}
        except Exception as exc:
            return {"ok": False, "error": f"Gagal kirim lokasi ({type(exc).__name__})."}

    async def answer_callback(self, callback_id: str, text: str) -> bool:
        if not self._bot_token:
            return False
        url = f"{self.BASE_API_URL}/bot{self._bot_token}/answerCallbackQuery"
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                response = await client.post(url, json={"callback_query_id": callback_id, "text": text[:200]})
                return response.status_code == 200 and bool(response.json().get("ok"))
        except Exception:
            return False

    async def set_webhook(self, url: str, secret_token: str) -> bool:
        if not self._bot_token or not url.startswith("https://") or not secret_token:
            return False
        endpoint = f"{self.BASE_API_URL}/bot{self._bot_token}/setWebhook"
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                response = await client.post(endpoint, json={
                    "url": url, "secret_token": secret_token,
                    "allowed_updates": ["message", "callback_query"],
                    "drop_pending_updates": False,
                })
                return response.status_code == 200 and bool(response.json().get("ok"))
        except Exception:
            return False
