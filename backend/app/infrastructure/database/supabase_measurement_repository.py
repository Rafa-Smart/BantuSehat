"""Supabase repository for typed patient device measurements."""

import logging
from typing import Any

from app.core.errors import ThirdPartyServiceError
from app.domain.repositories.base_measurement_repository import BaseMeasurementRepository
from app.infrastructure.database.supabase_client import SupabaseClient

logger = logging.getLogger(__name__)
TABLE = "patient_measurement_records"


class SupabaseMeasurementRepository(BaseMeasurementRepository):
    def __init__(self, client: SupabaseClient | None = None) -> None:
        self._client = client or SupabaseClient()

    def _require_configured(self) -> None:
        if not getattr(self._client, "is_configured", False):
            raise ThirdPartyServiceError("Riwayat pengukuran belum tersedia.")

    async def save_measurement(
        self,
        user_id: str,
        record_id: str,
        row: dict[str, Any],
    ) -> dict[str, Any]:
        self._require_configured()
        try:
            existing = await self._client.get(
                TABLE,
                {"id": f"eq.{record_id}", "user_id": f"eq.{user_id}", "limit": "1"},
            )
            if existing:
                rows = await self._client.patch(
                    TABLE,
                    {"id": f"eq.{record_id}", "user_id": f"eq.{user_id}"},
                    row,
                )
            else:
                rows = await self._client.post(TABLE, row)
        except Exception as exc:
            logger.warning("Gagal menyimpan pengukuran pasien (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("Riwayat pengukuran belum dapat disimpan.") from exc
        if not rows:
            raise ThirdPartyServiceError("Pengukuran belum berhasil disimpan.")
        return rows[0]

    async def list_measurements(
        self,
        user_id: str,
        *,
        instrument_id: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        self._require_configured()
        params = {
            "user_id": f"eq.{user_id}",
            "order": "measured_at.desc",
            "limit": str(limit),
            "offset": str(offset),
        }
        if instrument_id:
            params["instrument_id"] = f"eq.{instrument_id}"
        try:
            rows = await self._client.get(TABLE, params)
            return list(rows or [])
        except Exception as exc:
            logger.warning("Gagal membaca riwayat pengukuran pasien (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("Riwayat pengukuran belum dapat dimuat.") from exc

    async def delete_measurement(self, user_id: str, record_id: str) -> bool:
        self._require_configured()
        try:
            rows = await self._client.delete(
                TABLE,
                {"id": f"eq.{record_id}", "user_id": f"eq.{user_id}"},
            )
            return bool(rows)
        except Exception as exc:
            logger.warning("Gagal menghapus pengukuran pasien (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("Pengukuran belum dapat dihapus.") from exc
