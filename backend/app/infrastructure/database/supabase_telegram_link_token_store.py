from typing import Optional

from app.infrastructure.database.supabase_client import SupabaseClient


class SupabaseTelegramLinkTokenStore:
    """Token tautan Telegram sekali pakai; hanya hash SHA-256 yang disimpan."""

    TABLE = "telegram_link_tokens"

    def __init__(self, client: SupabaseClient):
        self._client = client

    async def create(self, token_hash: str, user_id: str, expires_at: str) -> None:
        await self._client.post(
            self.TABLE, {"token_hash": token_hash, "user_id": user_id, "expires_at": expires_at}
        )

    async def consume(self, token_hash: str, now_iso: str) -> Optional[str]:
        # PATCH bersyarat = atomik: hanya satu pemanggil yang melihat baris kembali.
        rows = await self._client.patch(
            self.TABLE,
            params={"token_hash": f"eq.{token_hash}", "used_at": "is.null", "expires_at": f"gt.{now_iso}"},
            data={"used_at": now_iso},
        )
        return rows[0]["user_id"] if rows else None
