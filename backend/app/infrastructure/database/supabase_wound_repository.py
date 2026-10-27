import logging
from typing import List, Optional
from app.domain.entities.wound_record import WoundScanRecord, WoundHealingPhase
from app.domain.repositories.base_wound_repository import BaseWoundRepository
from app.infrastructure.database.supabase_client import SupabaseClient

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
            "healing_phase": record.healing_phase.value,
            "estimated_healing_min_days": record.estimated_healing_min_days,
            "estimated_healing_max_days": record.estimated_healing_max_days,
            "infection_signs": record.infection_signs,
            "first_aid_steps": record.first_aid_steps,
            "image_path": record.image_path
        }

        try:
            res = await self._client.post("wound_records", payload)
            if res and isinstance(res, list) and len(res) > 0:
                return str(res[0].get("id", ""))
            elif res and isinstance(res, dict) and "id" in res:
                return str(res["id"])
        except Exception as e:
            logger.warning(f"[SupabaseWoundRepository] Gagal menyimpan ke Supabase: {e}")

        return record.id or "local-wound-record-001"

    async def get_wound_record_by_id(self, record_id: str) -> Optional[WoundScanRecord]:
        """Mengambil data rekam luka berdasarkan ID unik."""
        try:
            params = {"id": f"eq.{record_id}", "limit": "1"}
            res = await self._client.get("wound_records", params)
            if res and isinstance(res, list) and len(res) > 0:
                row = res[0]
                phase_str = row.get("healing_phase", "inflammatory")
                phase_enum = WoundHealingPhase(phase_str) if phase_str in WoundHealingPhase._value2member_map_ else WoundHealingPhase.INFLAMMATORY
                return WoundScanRecord(
                    id=str(row.get("id")),
                    user_id=str(row.get("user_id")),
                    consultation_id=row.get("consultation_id"),
                    wound_type=row.get("wound_type", ""),
                    healing_phase=phase_enum,
                    estimated_healing_min_days=int(row.get("estimated_healing_min_days", 3)),
                    estimated_healing_max_days=int(row.get("estimated_healing_max_days", 7)),
                    infection_signs=bool(row.get("infection_signs", False)),
                    first_aid_steps=row.get("first_aid_steps", []),
                    image_path=row.get("image_path"),
                    created_at=row.get("created_at")
                )
        except Exception as e:
            logger.warning(f"[SupabaseWoundRepository] Gagal membaca record {record_id}: {e}")

        return None

    async def list_user_wound_records(self, user_id: str, limit: int = 20) -> List[WoundScanRecord]:
        """Mengambil daftar riwayat luka pasien untuk pemantauan penyembuhan bertahap."""
        try:
            params = {
                "user_id": f"eq.{user_id}",
                "order": "created_at.desc",
                "limit": str(limit)
            }
            res = await self._client.get("wound_records", params)
            if not res or not isinstance(res, list):
                return []

            records = []
            for row in res:
                phase_str = row.get("healing_phase", "inflammatory")
                phase_enum = WoundHealingPhase(phase_str) if phase_str in WoundHealingPhase._value2member_map_ else WoundHealingPhase.INFLAMMATORY
                records.append(
                    WoundScanRecord(
                        id=str(row.get("id")),
                        user_id=str(row.get("user_id")),
                        consultation_id=row.get("consultation_id"),
                        wound_type=row.get("wound_type", ""),
                        healing_phase=phase_enum,
                        estimated_healing_min_days=int(row.get("estimated_healing_min_days", 3)),
                        estimated_healing_max_days=int(row.get("estimated_healing_max_days", 7)),
                        infection_signs=bool(row.get("infection_signs", False)),
                        first_aid_steps=row.get("first_aid_steps", []),
                        image_path=row.get("image_path"),
                        created_at=row.get("created_at")
                    )
                )
            return records
        except Exception as e:
            logger.warning(f"[SupabaseWoundRepository] Gagal mengambil riwayat {user_id}: {e}")
            return []
