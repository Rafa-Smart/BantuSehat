"""Port penyimpanan token tautan Telegram sekali pakai."""

from typing import Optional, Protocol


class TelegramLinkTokenStore(Protocol):
    async def create(self, token_hash: str, user_id: str, expires_at: str) -> None: ...

    async def consume(self, token_hash: str, now_iso: str) -> Optional[str]:
        """Tandai terpakai secara atomik; kembalikan user_id, atau None bila tak ada/kedaluwarsa/terpakai."""
        ...
