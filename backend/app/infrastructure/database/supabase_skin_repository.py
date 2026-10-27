import logging
from typing import List, Optional
from app.domain.entities.skin_record import SkinScanRecord, LesionRiskLevel
from app.domain.repositories.base_skin_repository import BaseSkinRepository
from app.infrastructure.database.supabase_client import SupabaseClient

logger = logging.getLogger(__name__)

class SupabaseSkinRepository(BaseSkinRepository):
    """
    Implementasi persistensi rekam medis lesi kulit ke Supabase PostgREST
    (tabel public.skin_records dan private storage).
    """

    def __init__(self, client: SupabaseClient):
        self._client = client

    async def save_skin_record(self, record: SkinScanRecord) -> str:
        """Menyimpan entitas SkinScanRecord ke tabel public.skin_records."""
        payload = {
            "user_id": record.user_id,
            "consultation_id": record.consultation_id,
            "predicted_class": record.predicted_class,
            "confidence": float(round(record.confidence, 4)),
            "risk_level": record.risk_level.value,
            "image_path": record.image_path,
            "gradcam_path": record.gradcam_path
        }

        try:
            res = await self._client.post("skin_records", payload)
            if res and isinstance(res, list) and len(res) > 0:
                return str(res[0].get("id", ""))
            elif res and isinstance(res, dict) and "id" in res:
                return str(res["id"])
        except Exception as e:
            logger.warning(f"[SupabaseSkinRepository] Gagal menyimpan ke Supabase: {e}")

        # Resilient fallback ID jika offline / guest
        return record.id or "local-skin-record-001"

    async def get_skin_record_by_id(self, record_id: str) -> Optional[SkinScanRecord]:
        """Mengambil data rekam medis kulit berdasarkan ID unik."""
        try:
            params = {"id": f"eq.{record_id}", "limit": "1"}
            res = await self._client.get("skin_records", params)
            if res and isinstance(res, list) and len(res) > 0:
                row = res[0]
                risk_str = row.get("risk_level", "low")
                risk_enum = LesionRiskLevel(risk_str) if risk_str in LesionRiskLevel._value2member_map_ else LesionRiskLevel.LOW
                return SkinScanRecord(
                    id=str(row.get("id")),
                    user_id=str(row.get("user_id")),
                    consultation_id=row.get("consultation_id"),
                    predicted_class=row.get("predicted_class", ""),
                    confidence=float(row.get("confidence", 0.0)),
                    risk_level=risk_enum,
                    image_path=row.get("image_path"),
                    gradcam_path=row.get("gradcam_path"),
                    created_at=row.get("created_at")
                )
        except Exception as e:
            logger.warning(f"[SupabaseSkinRepository] Gagal membaca record {record_id}: {e}")

        return None

    async def list_user_skin_records(self, user_id: str, limit: int = 20) -> List[SkinScanRecord]:
        """Mengambil daftar riwayat lesi kulit pasien (untuk pemantauan evolusi / Evolving)."""
        try:
            params = {
                "user_id": f"eq.{user_id}",
                "order": "created_at.desc",
                "limit": str(limit)
            }
            res = await self._client.get("skin_records", params)
            if not res or not isinstance(res, list):
                return []

            records = []
            for row in res:
                risk_str = row.get("risk_level", "low")
                risk_enum = LesionRiskLevel(risk_str) if risk_str in LesionRiskLevel._value2member_map_ else LesionRiskLevel.LOW
                records.append(
                    SkinScanRecord(
                        id=str(row.get("id")),
                        user_id=str(row.get("user_id")),
                        consultation_id=row.get("consultation_id"),
                        predicted_class=row.get("predicted_class", ""),
                        confidence=float(row.get("confidence", 0.0)),
                        risk_level=risk_enum,
                        image_path=row.get("image_path"),
                        gradcam_path=row.get("gradcam_path"),
                        created_at=row.get("created_at")
                    )
                )
            return records
        except Exception as e:
            logger.warning(f"[SupabaseSkinRepository] Gagal mengambil riwayat {user_id}: {e}")
            return []
