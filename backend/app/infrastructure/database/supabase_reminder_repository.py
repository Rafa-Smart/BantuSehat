import logging
from datetime import datetime, timezone
from typing import List, Optional
from app.domain.entities.patient_reminder import (
    PatientReminder,
    PatientAdherenceLog,
    ReminderType,
    AdherenceAction,
    ReminderSource,
)
from app.domain.repositories.base_reminder_repository import BaseReminderRepository
from app.infrastructure.database.supabase_client import SupabaseClient
from app.core.errors import ThirdPartyServiceError

logger = logging.getLogger(__name__)

class SupabaseReminderRepository(BaseReminderRepository):
    """
    Implementasi persistensi pengingat medis dan log kepatuhan pasien ke Supabase PostgREST
    (tabel public.patient_reminders & public.patient_adherence_logs).
    """

    def __init__(self, client: Optional[SupabaseClient] = None):
        self._client = client or SupabaseClient()

    async def upsert_reminders(self, patient_id: str, reminders: List[PatientReminder]) -> List[PatientReminder]:
        """Melakukan upsert daftar jadwal pengingat milik pasien."""
        if not reminders:
            return reminders
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Penyimpanan pengingat belum tersedia.")

        saved: List[PatientReminder] = []
        for r in reminders:
            payload = {
                "id": r.id,
                "patient_id": patient_id,
                "title": r.title,
                "reminder_type": r.reminder_type.value if isinstance(r.reminder_type, ReminderType) else r.reminder_type,
                "dosage_instructions": r.dosage_instructions,
                "scheduled_times": r.scheduled_times,
                "start_date": r.start_date,
                "end_date": r.end_date,
                "is_active": r.is_active,
                "source": r.source.value if isinstance(r.source, ReminderSource) else r.source,
                "updated_at": r.updated_at or datetime.now(timezone.utc).isoformat(),
            }
            try:
                # Upsert ke PostgREST menggunakan resolution merge-duplicates
                await self._client.upsert("patient_reminders", payload)
                saved.append(r)
            except Exception as e:
                logger.warning("Upsert reminder %s gagal (%s).", r.id, type(e).__name__)
                raise ThirdPartyServiceError("Pengingat gagal disimpan.") from e
        return saved

    async def get_reminder_updated_at(self, patient_id: str, ids: List[str]) -> dict:
        """Peta id -> updated_at untuk pengingat milik pasien (termasuk yang sudah nonaktif)."""
        if not ids:
            return {}
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Penyimpanan pengingat belum tersedia.")
        try:
            quoted = ",".join(f'"{item}"' for item in ids)
            rows = await self._client.get("patient_reminders", {
                "patient_id": f"eq.{patient_id}",
                "id": f"in.({quoted})",
                "select": "id,updated_at",
            })
            if not isinstance(rows, list):
                raise ValueError("Respons versi pengingat tidak valid.")
            return {row["id"]: row.get("updated_at") for row in rows if isinstance(row, dict) and row.get("id")}
        except Exception as e:
            logger.warning("Gagal membaca versi pengingat (%s).", type(e).__name__)
            raise ThirdPartyServiceError("Pengingat gagal diperiksa.") from e

    async def append_adherence_logs(self, patient_id: str, logs: List[PatientAdherenceLog]) -> List[PatientAdherenceLog]:
        """Menambahkan log kepatuhan minum obat / perawatan luka."""
        if not logs:
            return logs
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Penyimpanan log pengingat belum tersedia.")

        saved: List[PatientAdherenceLog] = []
        for log_item in logs:
            payload = {
                "id": log_item.id,
                "reminder_id": log_item.reminder_id,
                "patient_id": patient_id,
                "scheduled_time": log_item.scheduled_time,
                "recorded_at": log_item.recorded_at,
                "action": log_item.action.value if isinstance(log_item.action, AdherenceAction) else log_item.action,
            }
            try:
                await self._client.upsert("patient_adherence_logs", payload)
                saved.append(log_item)
            except Exception as e:
                logger.warning("Append adherence log %s gagal (%s).", log_item.id, type(e).__name__)
                raise ThirdPartyServiceError("Log pengingat gagal disimpan.") from e
        return saved

    async def get_active_reminders(self, patient_id: str) -> List[PatientReminder]:
        """Mengambil semua jadwal pengingat aktif milik pasien."""
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Penyimpanan pengingat belum tersedia.")
        try:
            params = {
                "patient_id": f"eq.{patient_id}",
                "is_active": "eq.true",
                "order": "created_at.desc",
            }
            res = await self._client.get("patient_reminders", params)
            if not isinstance(res, list):
                raise ValueError("Respons pengingat aktif tidak valid.")
            return [self._map_row_to_reminder(row) for row in res]
        except Exception as e:
            logger.warning("Gagal mengambil active reminders (%s).", type(e).__name__)
            raise ThirdPartyServiceError("Pengingat aktif gagal dimuat.") from e

    async def get_adherence_history(self, patient_id: str, reminder_id: Optional[str] = None) -> List[PatientAdherenceLog]:
        """Mengambil riwayat kepatuhan pasien."""
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Penyimpanan log pengingat belum tersedia.")
        try:
            params = {
                "patient_id": f"eq.{patient_id}",
                "order": "recorded_at.desc",
                "limit": "100",
            }
            if reminder_id:
                params["reminder_id"] = f"eq.{reminder_id}"
            res = await self._client.get("patient_adherence_logs", params)
            if not isinstance(res, list):
                raise ValueError("Respons log pengingat tidak valid.")
            return [self._map_row_to_adherence_log(row) for row in res]
        except Exception as e:
            logger.warning("Gagal mengambil adherence history (%s).", type(e).__name__)
            raise ThirdPartyServiceError("Log pengingat gagal dimuat.") from e

    def _map_row_to_reminder(self, row: dict) -> PatientReminder:
        return PatientReminder(
            id=str(row.get("id")),
            patient_id=str(row.get("patient_id")),
            title=row.get("title", ""),
            reminder_type=ReminderType(row.get("reminder_type", "medication")),
            dosage_instructions=row.get("dosage_instructions"),
            scheduled_times=row.get("scheduled_times") or [],
            start_date=row.get("start_date", ""),
            end_date=row.get("end_date"),
            is_active=bool(row.get("is_active", True)),
            source=ReminderSource(row.get("source", "manual")),
            created_at=row.get("created_at"),
            updated_at=row.get("updated_at"),
        )

    def _map_row_to_adherence_log(self, row: dict) -> PatientAdherenceLog:
        return PatientAdherenceLog(
            id=str(row.get("id")),
            reminder_id=str(row.get("reminder_id")),
            patient_id=str(row.get("patient_id")),
            scheduled_time=row.get("scheduled_time", ""),
            recorded_at=row.get("recorded_at", ""),
            action=AdherenceAction(row.get("action", "taken")),
            created_at=row.get("created_at"),
        )
