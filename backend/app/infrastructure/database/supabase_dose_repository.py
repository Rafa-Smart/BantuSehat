from datetime import date, datetime
from typing import Any
from uuid import UUID
import httpx

from app.infrastructure.database.supabase_client import SupabaseClient
from app.core.errors import ThirdPartyServiceError


class SupabaseDoseRepository:
    def __init__(self, client: SupabaseClient):
        self._client = client

    async def set_state(
        self, *, patient_id: str, reminder_id: str, scheduled_date: date,
        scheduled_time: str, status: str, source: str,
        taken_at: datetime | None = None, allow_correction: bool = False,
    ) -> dict[str, Any]:
        try:
            row = await self._client.rpc("set_patient_dose_state", {
                "p_patient_id": str(UUID(patient_id)),
                "p_reminder_id": str(UUID(reminder_id)),
                "p_scheduled_date": scheduled_date.isoformat(),
                "p_scheduled_time": scheduled_time,
                "p_status": status,
                "p_source": source,
                "p_taken_at": taken_at.isoformat() if taken_at else None,
                "p_allow_correction": allow_correction,
            })
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == 400 and "dose slot does not belong" in exc.response.text:
                raise ValueError("Jadwal dosis tidak ditemukan untuk akun ini.") from None
            raise ThirdPartyServiceError("Status dosis belum dapat disimpan.") from exc
        if not isinstance(row, dict):
            raise ThirdPartyServiceError("Status dosis tidak dapat disimpan.")
        return row

    async def list_states(self, patient_id: str, since: date | None = None) -> list[dict[str, Any]]:
        params = {
            "patient_id": f"eq.{patient_id}",
            "select": "id,reminder_id,scheduled_date,scheduled_time,status,taken_at,updated_at",
            "order": "scheduled_date.desc,scheduled_time.desc",
            "limit": "500",
        }
        if since:
            params["scheduled_date"] = f"gte.{since.isoformat()}"
        return await self._client.get("patient_dose_occurrences", params)

    async def get_state(self, patient_id: str, reminder_id: str, scheduled_date: date, scheduled_time: str) -> dict[str, Any] | None:
        rows = await self._client.get("patient_dose_occurrences", {
            "patient_id": f"eq.{patient_id}", "reminder_id": f"eq.{reminder_id}",
            "scheduled_date": f"eq.{scheduled_date.isoformat()}",
            "scheduled_time": f"eq.{scheduled_time}", "limit": 1,
        })
        return rows[0] if rows else None
