"""Dose occurrence repository port for application use cases."""

from datetime import date, datetime
from typing import Any, Protocol


class DoseRepository(Protocol):
    async def set_state(
        self,
        *,
        patient_id: str,
        reminder_id: str,
        scheduled_date: date,
        scheduled_time: str,
        status: str,
        source: str,
        taken_at: datetime | None = None,
        allow_correction: bool = False,
    ) -> dict[str, Any]: ...

    async def list_states(
        self,
        patient_id: str,
        since: date | None = None,
    ) -> list[dict[str, Any]]: ...

    async def get_state(
        self,
        patient_id: str,
        reminder_id: str,
        scheduled_date: date,
        scheduled_time: str,
    ) -> dict[str, Any] | None: ...
