from abc import ABC, abstractmethod
from typing import Any


class BaseSoapShareBundleRepository(ABC):
    """Tautan yang memuat beberapa rekam SOAP sekaligus."""

    @abstractmethod
    async def create(
        self,
        patient_id: str,
        token_hash: str,
        record_ids: list[str],
        share_options: dict[str, bool],
    ) -> dict[str, Any]: ...

    @abstractmethod
    async def by_token(self, token_hash: str) -> dict[str, Any] | None: ...

    @abstractmethod
    async def revoke(self, bundle_id: str, patient_id: str) -> bool: ...
