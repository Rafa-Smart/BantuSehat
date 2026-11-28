import logging
from typing import Any, Dict, Optional
import httpx

logger = logging.getLogger("healty.telegram")


class TelegramBotClient:
    """Thin async client untuk Telegram Bot API sendMessage (tanpa dependensi eksternal tambahan)."""

    BASE_API_URL = "https://api.telegram.org"

    def __init__(self, bot_token: str, timeout_seconds: float = 8.0):
        self._bot_token = (bot_token or "").strip()
        self._timeout = timeout_seconds

    @property
    def is_configured(self) -> bool:
        return bool(self._bot_token)

    async def send_message(
        self,
        chat_id: int,
        text: str,
        parse_mode: Optional[str] = "HTML",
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
