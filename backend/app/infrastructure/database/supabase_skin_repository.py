import logging
import math
from typing import List, Optional
from app.domain.entities.skin_record import SkinScanRecord, LesionRiskLevel
from app.domain.repositories.base_skin_repository import BaseSkinRepository
from app.infrastructure.database.supabase_client import SupabaseClient
from app.core.errors import ThirdPartyServiceError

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
            "focus_overlay_path": record.focus_overlay_path,
        }

        try:
            res = await self._client.post("skin_records", payload)
            if res and isinstance(res, list) and len(res) > 0:
                record_id = str(res[0].get("id", ""))
                if record_id:
                    return record_id
            elif res and isinstance(res, dict) and "id" in res:
                return str(res["id"])
        except Exception as e:
            logger.warning("Penyimpanan DermaScan gagal (%s).", type(e).__name__)
            raise ThirdPartyServiceError("Hasil DermaScan belum berhasil disimpan. Coba lagi.") from e
        raise ThirdPartyServiceError("Hasil DermaScan belum berhasil disimpan. Coba lagi.")

    async def attach_patient_summary(self, record_id: str, patient_summary: dict) -> None:
        """Simpan penjelasan awam scan pada rekamannya (dipakai ulang di catatan SOAP). Gagal = diabaikan."""
        try:
            await self._client.patch("skin_records", {"id": f"eq.{record_id}"}, {"patient_summary": patient_summary})
        except Exception as exc:  # penjelasan tambahan tidak boleh menggagalkan hasil scan
            logger.warning("Penjelasan DermaScan tidak tersimpan (%s).", type(exc).__name__)

    async def get_skin_record_by_id(self, record_id: str) -> Optional[SkinScanRecord]:
        """Mengambil data rekam medis kulit berdasarkan ID unik."""
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Riwayat DermaScan sementara tidak tersedia.")
        try:
            params = {"id": f"eq.{record_id}", "limit": "1"}
            res = await self._client.get("skin_records", params)
            rows = self._validate_rows(res)
            return self._map_row_to_record(rows[0]) if rows else None
        except ThirdPartyServiceError:
            raise
        except Exception as exc:
            logger.warning("Pembacaan record DermaScan gagal (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("Riwayat DermaScan sementara tidak tersedia.") from exc

    async def list_user_skin_records(self, user_id: str, limit: int = 20) -> List[SkinScanRecord]:
        """Mengambil daftar riwayat lesi kulit pasien (untuk pemantauan evolusi / Evolving)."""
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Riwayat DermaScan sementara tidak tersedia.")
        try:
            params = {
                "user_id": f"eq.{user_id}",
                "order": "created_at.desc",
                "limit": str(limit)
            }
            res = await self._client.get("skin_records", params)
            return [self._map_row_to_record(row) for row in self._validate_rows(res)]
        except ThirdPartyServiceError:
            raise
        except Exception as exc:
            logger.warning("Pembacaan riwayat DermaScan gagal (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("Riwayat DermaScan sementara tidak tersedia.") from exc

    @staticmethod
    def _validate_rows(value) -> list[dict]:
        if not isinstance(value, list) or any(not isinstance(row, dict) for row in value):
            raise ThirdPartyServiceError("Respons riwayat DermaScan tidak valid.")
        return value

    @staticmethod
    def _map_row_to_record(row: dict) -> SkinScanRecord:
        record_id = row.get("id")
        user_id = row.get("user_id")
        predicted_class = row.get("predicted_class")
        confidence = row.get("confidence")
        risk_value = row.get("risk_level")
        consultation_id = row.get("consultation_id")
        image_path = row.get("image_path")
        focus_overlay_path = row.get("focus_overlay_path")
        gradcam_path = row.get("gradcam_path")
        created_at = row.get("created_at")
        try:
            risk = LesionRiskLevel(risk_value)
        except (ValueError, TypeError) as exc:
            raise ThirdPartyServiceError("Tingkat risiko DermaScan tersimpan tidak valid.") from exc
        if (
            not isinstance(record_id, str) or not record_id.strip()
            or not isinstance(user_id, str) or not user_id.strip()
            or not isinstance(predicted_class, str) or not predicted_class.strip()
            or isinstance(confidence, bool) or not isinstance(confidence, (int, float))
            or not math.isfinite(confidence) or not 0 <= confidence <= 1
            or (consultation_id is not None and not isinstance(consultation_id, str))
            or (image_path is not None and not isinstance(image_path, str))
            or (focus_overlay_path is not None and not isinstance(focus_overlay_path, str))
            or (gradcam_path is not None and not isinstance(gradcam_path, str))
            or (created_at is not None and not isinstance(created_at, str))
        ):
            raise ThirdPartyServiceError("Data DermaScan tersimpan tidak lengkap.")
        return SkinScanRecord(
            id=record_id,
            user_id=user_id,
            consultation_id=consultation_id,
            predicted_class=predicted_class,
            confidence=float(confidence),
            risk_level=risk,
            image_path=image_path,
            focus_overlay_path=focus_overlay_path,
            gradcam_path=gradcam_path,
            created_at=created_at,
        )
