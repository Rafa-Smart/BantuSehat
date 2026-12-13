"""Telegram Bot API gateway port."""

from typing import Any, Dict, List, Optional, Protocol


class TelegramBotGateway(Protocol):
    @property
    def is_configured(self) -> bool: ...

    async def get_identity(self) -> Dict[str, Any]: ...

    async def send_message(
        self,
        chat_id: int,
        text: str,
        *,
        inline_keyboard: Optional[List[List[Dict[str, str]]]] = None,
    ) -> Dict[str, Any]: ...

    async def send_location(
        self,
        chat_id: int,
        latitude: float,
        longitude: float,
    ) -> Dict[str, Any]: ...

    async def answer_callback(self, callback_id: str, text: str) -> bool: ...

    async def set_webhook(self, url: str, secret_token: str) -> bool: ...
