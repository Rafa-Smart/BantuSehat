from datetime import date, datetime, timedelta, timezone
from typing import Any

from app.application.ports.dose_repository import DoseRepository


class ManageDoseStateUseCase:
    def __init__(self, repo: DoseRepository):
        self._repo = repo

    async def set_state(
        self, *, patient_id: str, reminder_id: str, scheduled_date: date,
        scheduled_time: str, status: str, source: str,
        taken_at: datetime | None = None, allow_correction: bool = False,
    ) -> dict[str, Any]:
        today = datetime.now(timezone.utc).date()
        # The appointment date is a local calendar day. UTC may already be on
        # the following day (or still on the previous day) at the boundary.
        if scheduled_date > today + timedelta(days=1) or scheduled_date < today - timedelta(days=91):
            raise ValueError("Tanggal dosis di luar rentang pencatatan.")
        if status == "pending" and not allow_correction:
            raise ValueError("Koreksi hanya dapat dilakukan di halaman Pengingat.")
        return await self._repo.set_state(
            patient_id=patient_id, reminder_id=reminder_id,
            scheduled_date=scheduled_date, scheduled_time=scheduled_time,
            status=status, source=source, taken_at=taken_at,
            allow_correction=allow_correction,
        )

    async def list_states(self, patient_id: str, since: date | None = None) -> list[dict[str, Any]]:
        return await self._repo.list_states(patient_id, since)
