import unicodedata

from app.domain.repositories.base_account_label_repository import BaseAccountLabelRepository


class ManageAccountLabelUseCase:
    def __init__(self, repository: BaseAccountLabelRepository):
        self._repository = repository

    async def get(self, user_id: str) -> str:
        return (await self._repository.get_label(user_id)) or ""

    async def set(self, user_id: str, label: str) -> str:
        normalized = label.strip()
        if len(normalized) > 32:
            raise ValueError("Nama akun maksimal 32 karakter.")
        if any(unicodedata.category(char).startswith("C") for char in normalized):
            raise ValueError("Nama akun berisi karakter yang tidak didukung.")
        return await self._repository.save_label(user_id, normalized)
