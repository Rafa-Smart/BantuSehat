import logging
from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import uuid4
from app.domain.entities.screening_record import ScreeningRecord, ScreeningRecordFilter
from app.domain.repositories.base_screening_repository import BaseScreeningRepository
from app.infrastructure.database.supabase_client import SupabaseClient
from app.core.errors import ThirdPartyServiceError

logger = logging.getLogger(__name__)


def _parse_datetime(val: Any) -> Optional[datetime]:
    if not val:
        return None
    if isinstance(val, datetime):
        return val
    try:
        # ISO format parser
        return datetime.fromisoformat(str(val).replace("Z", "+00:00"))
    except Exception:
        return None


def _map_row_to_screening_record(row: Dict[str, Any]) -> ScreeningRecord:
    return ScreeningRecord(
        id=str(row.get("id") or ""),
        user_id=str(row.get("user_id") or ""),
        module_id=str(row.get("module_id") or ""),
        module_title=str(row.get("module_title") or ""),
        category=str(row.get("category") or "mild"),
        risk_level=str(row.get("risk_level") or "low"),
        score=int(row.get("score") or 0),
        module_version=row.get("module_version"),
        catalog_source=row.get("catalog_source"),
        answers=dict(row.get("answers") or {}),
        triggered_rules=list(row.get("triggered_rules") or []),
        red_flags=list(row.get("red_flags") or []),
        handoff_triggers=list(row.get("handoff_triggers") or []),
        title=str(row.get("title") or ""),
        summary=str(row.get("summary") or ""),
        next_steps=list(row.get("next_steps") or []),
        disclaimer=str(row.get("disclaimer") or ""),
        created_at=_parse_datetime(row.get("created_at")),
        updated_at=_parse_datetime(row.get("updated_at")),
    )


class SupabaseScreeningRepository(BaseScreeningRepository):
    """Implementasi BaseScreeningRepository menggunakan Supabase PostgREST (public.patient_screening_records)."""

    TABLE = "patient_screening_records"

    def __init__(self, client: Optional[SupabaseClient] = None):
        self._client = client or SupabaseClient()

    async def save_record(self, record: ScreeningRecord) -> ScreeningRecord:
        if not getattr(self._client, "is_configured", True):
            return record

        record_id = record.id if record.id else str(uuid4())
        payload = {
            "id": record_id,
            "user_id": record.user_id,
            "module_id": record.module_id,
            "module_title": record.module_title,
            "category": record.category,
            "risk_level": record.risk_level,
            "score": record.score,
            "module_version": record.module_version,
            "catalog_source": record.catalog_source,
            "answers": record.answers,
            "triggered_rules": record.triggered_rules,
            "red_flags": record.red_flags,
            "handoff_triggers": record.handoff_triggers,
            "title": record.title,
            "summary": record.summary,
            "next_steps": record.next_steps,
            "disclaimer": record.disclaimer,
        }

        try:
            res = await self._client.post(self.TABLE, payload)
            if res and isinstance(res, list) and len(res) > 0:
                return _map_row_to_screening_record(res[0])
            record.id = record_id
            return record
        except Exception as exc:
            logger.warning("Gagal menyimpan rekam skrining %s ke Supabase.", record_id)
            raise ThirdPartyServiceError("Rekam riwayat skrining belum berhasil disimpan ke cloud.") from exc

    async def get_records(self, filter_params: ScreeningRecordFilter) -> List[ScreeningRecord]:
        if not getattr(self._client, "is_configured", True):
            return []

        params: Dict[str, Any] = {
            "user_id": f"eq.{filter_params.user_id}",
            "order": "created_at.desc",
            "limit": str(filter_params.limit),
            "offset": str(filter_params.offset),
        }
        if filter_params.module_id:
            params["module_id"] = f"eq.{filter_params.module_id}"
        if filter_params.category:
            params["category"] = f"eq.{filter_params.category}"

        try:
            rows = await self._client.get(self.TABLE, params=params)
            return [_map_row_to_screening_record(r) for r in rows]
        except Exception as exc:
            logger.warning("Gagal mengambil riwayat skrining pasien dari Supabase.")
            raise ThirdPartyServiceError("Riwayat skrining belum dapat dimuat dari cloud.") from exc

    async def get_record_by_id(self, record_id: str, user_id: str) -> Optional[ScreeningRecord]:
        if not getattr(self._client, "is_configured", True):
            return None

        params = {
            "id": f"eq.{record_id}",
            "user_id": f"eq.{user_id}",
            "limit": "1",
        }
        try:
            rows = await self._client.get(self.TABLE, params=params)
            if rows and len(rows) > 0:
                return _map_row_to_screening_record(rows[0])
            return None
        except Exception as exc:
            logger.warning("Gagal memuat rekam skrining %s.", record_id)
            raise ThirdPartyServiceError("Detail riwayat skrining tidak dapat dibaca.") from exc

    async def delete_record(self, record_id: str, user_id: str) -> bool:
        if not getattr(self._client, "is_configured", True):
            return True

        params = {
            "id": f"eq.{record_id}",
            "user_id": f"eq.{user_id}",
        }
        try:
            res = await self._client.delete(self.TABLE, params=params)
            return True
        except Exception as exc:
            logger.warning("Gagal menghapus rekam skrining %s.", record_id)
            raise ThirdPartyServiceError("Rekam riwayat skrining gagal dihapus.") from exc
