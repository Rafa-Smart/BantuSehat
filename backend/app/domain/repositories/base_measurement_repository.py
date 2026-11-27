"""Domain repository interface for typed patient device measurements."""

from abc import ABC, abstractmethod
from typing import Any


class BaseMeasurementRepository(ABC):
    @abstractmethod
    async def save_measurement(
        self,
        user_id: str,
        record_id: str,
        row: dict[str, Any],
    ) -> dict[str, Any]:
        """Persist or idempotently update a typed measurement record for user_id."""

    @abstractmethod
    async def list_measurements(
        self,
        user_id: str,
        *,
        instrument_id: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        """List typed measurement records for user_id ordered newest first."""

    @abstractmethod
    async def delete_measurement(self, user_id: str, record_id: str) -> bool:
        """Delete a measurement record belonging to user_id. Returns True if deleted."""
