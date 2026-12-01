from app.core.errors import ThirdPartyServiceError
from app.domain.repositories.base_account_label_repository import BaseAccountLabelRepository
from app.infrastructure.database.supabase_client import SupabaseClient


class SupabaseAccountLabelRepository(BaseAccountLabelRepository):
    def __init__(self, client: SupabaseClient):
        self._client = client

    async def get_label(self, user_id: str) -> str | None:
        if not self._client.is_configured:
            raise ThirdPartyServiceError("Penyimpanan preferensi akun belum tersedia.")
        rows = await self._client.get(
            "profiles",
            params={"id": f"eq.{user_id}", "select": "account_label", "limit": "1"},
        )
        if not rows:
            return None
        label = rows[0].get("account_label")
        return label if isinstance(label, str) else None

    async def save_label(self, user_id: str, label: str) -> str:
        if not self._client.is_configured:
            raise ThirdPartyServiceError("Penyimpanan preferensi akun belum tersedia.")
        rows = await self._client.patch(
            "profiles",
            params={"id": f"eq.{user_id}"},
            data={"account_label": label or None},
        )
        if not rows:
            raise ThirdPartyServiceError("Profil akun belum tersedia untuk menyimpan label.")
        saved = rows[0].get("account_label")
        return saved if isinstance(saved, str) else ""
