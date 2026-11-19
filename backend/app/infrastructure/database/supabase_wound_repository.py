import logging
from typing import List, Optional
from app.domain.entities.wound_record import WoundScanRecord, WoundHealingPhase
from app.domain.repositories.base_wound_repository import BaseWoundRepository
from app.infrastructure.database.supabase_client import SupabaseClient
from app.core.errors import ThirdPartyServiceError

logger = logging.getLogger(__name__)

class SupabaseWoundRepository(BaseWoundRepository):
    """
    Implementasi persistensi rekam medis analisis luka ke Supabase PostgREST (tabel public.wound_records).
    """

    def __init__(self, client: SupabaseClient):
        self._client = client

    async def save_wound_record(self, record: WoundScanRecord) -> str:
        """Menyimpan entitas WoundScanRecord ke tabel public.wound_records."""
        payload = {
            "user_id": record.user_id,
            "consultation_id": record.consultation_id,
            "wound_type": record.wound_type,
            "healing_phase": record.healing_phase.value if record.healing_phase else None,
            "estimated_healing_min_days": record.estimated_healing_min_days,
            "estimated_healing_max_days": record.estimated_healing_max_days,
            "infection_signs": record.infection_signs,
            "first_aid_steps": record.first_aid_steps,
            "image_path": record.image_path,
            "tetanus_risk": record.tetanus_risk,
            "emergency_level": record.emergency_level,
            "clinical_summary": record.clinical_summary,
        }

        try:
            res = await self._client.post("wound_records", payload)
            if res and isinstance(res, list) and len(res) > 0:
                record_id = str(res[0].get("id", ""))
                if record_id:
                    return record_id
            elif res and isinstance(res, dict) and "id" in res:
                record_id = str(res["id"])
                if record_id:
                    return record_id
        except Exception as e:
            logger.warning("Penyimpanan WoundScan gagal (%s).", type(e).__name__)
            raise ThirdPartyServiceError("Hasil WoundScan belum berhasil disimpan. Coba lagi.") from e
        raise ThirdPartyServiceError("Hasil WoundScan belum berhasil disimpan. Coba lagi.")

    async def get_wound_record_by_id(self, record_id: str) -> Optional[WoundScanRecord]:
        """Mengambil data rekam luka berdasarkan ID unik."""
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Riwayat WoundScan sementara tidak tersedia.")
        try:
            params = {"id": f"eq.{record_id}", "limit": "1"}
            res = await self._client.get("wound_records", params)
            rows = self._validate_rows(res)
            return self._map_row_to_record(rows[0]) if rows else None
        except ThirdPartyServiceError:
            raise
        except Exception as exc:
            logger.warning("Pembacaan record WoundScan gagal (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("Riwayat WoundScan sementara tidak tersedia.") from exc

    async def list_user_wound_records(self, user_id: str, limit: int = 20) -> List[WoundScanRecord]:
        """Mengambil daftar riwayat luka pasien untuk pemantauan penyembuhan bertahap."""
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Riwayat WoundScan sementara tidak tersedia.")
        try:
            params = {
                "user_id": f"eq.{user_id}",
                "order": "created_at.desc",
                "limit": str(limit)
            }
            res = await self._client.get("wound_records", params)
            return [self._map_row_to_record(row) for row in self._validate_rows(res)]
        except ThirdPartyServiceError:
            raise
        except Exception as exc:
            logger.warning("Pembacaan riwayat WoundScan gagal (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("Riwayat WoundScan sementara tidak tersedia.") from exc

    @staticmethod
    def _validate_rows(value) -> list[dict]:
        if not isinstance(value, list) or any(not isinstance(row, dict) for row in value):
            raise ThirdPartyServiceError("Respons riwayat WoundScan tidak valid.")
        return value

    @staticmethod
    def _map_row_to_record(row: dict) -> WoundScanRecord:
        record_id = row.get("id")
        user_id = row.get("user_id")
        wound_type = row.get("wound_type")
        phase_value = row.get("healing_phase")
        min_days = row.get("estimated_healing_min_days")
        max_days = row.get("estimated_healing_max_days")
        infection_signs = row.get("infection_signs")
        first_aid_steps = row.get("first_aid_steps")
        consultation_id = row.get("consultation_id")
        image_path = row.get("image_path")
        tetanus_risk = row.get("tetanus_risk")
        emergency_level = row.get("emergency_level")
        clinical_summary = row.get("clinical_summary")
        created_at = row.get("created_at")
        try:
            phase = WoundHealingPhase(phase_value) if phase_value is not None else None
        except (ValueError, TypeError) as exc:
            raise ThirdPartyServiceError("Fase penyembuhan tersimpan tidak valid.") from exc
        phase_data_valid = (
            phase is None and min_days is None and max_days is None
        ) or (
            phase is not None
            and isinstance(min_days, int) and not isinstance(min_days, bool) and min_days >= 0
            and isinstance(max_days, int) and not isinstance(max_days, bool) and max_days >= min_days
        )
        if (
            not isinstance(record_id, str) or not record_id.strip()
            or not isinstance(user_id, str) or not user_id.strip()
            or not isinstance(wound_type, str) or not wound_type.strip()
            or not phase_data_valid
            or not isinstance(infection_signs, bool)
            or not isinstance(first_aid_steps, list)
            or any(not isinstance(step, dict) for step in first_aid_steps)
            or (tetanus_risk is not None and not isinstance(tetanus_risk, bool))
            or (emergency_level is not None and (
                not isinstance(emergency_level, str)
                or emergency_level not in {"green", "yellow", "red"}
            ))
            or (clinical_summary is not None and not isinstance(clinical_summary, str))
            or (consultation_id is not None and not isinstance(consultation_id, str))
            or (image_path is not None and not isinstance(image_path, str))
            or (created_at is not None and not isinstance(created_at, str))
        ):
            raise ThirdPartyServiceError("Data WoundScan tersimpan tidak lengkap.")
        return WoundScanRecord(
            id=record_id,
            user_id=user_id,
            consultation_id=consultation_id,
            wound_type=wound_type,
            healing_phase=phase,
            estimated_healing_min_days=min_days,
            estimated_healing_max_days=max_days,
            infection_signs=infection_signs,
            first_aid_steps=first_aid_steps,
            image_path=image_path,
            tetanus_risk=tetanus_risk,
            emergency_level=emergency_level,
            clinical_summary=clinical_summary,
            created_at=created_at,
        )
