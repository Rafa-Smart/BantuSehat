import logging
import math
from typing import List, Optional, Tuple
from app.domain.entities.lab_record import LabTestItem, LabValueStatus, LabAnalysisResult
from app.domain.repositories.base_lab_repository import BaseLabRepository
from app.infrastructure.database.supabase_client import SupabaseClient
from app.core.errors import ThirdPartyServiceError

logger = logging.getLogger("healty.supabase_lab_repo")


def _is_finite_number(value) -> bool:
    return not isinstance(value, bool) and isinstance(value, (float, int)) and math.isfinite(value)


def _parse_history_row(row: dict) -> Tuple[Tuple[Optional[str], str], LabTestItem]:
    """Validasi satu baris lab_records; kembalikan ((consultation_id, created_at), item)."""
    test_name = row.get("test_name")
    loinc_code = row.get("loinc_code")
    unit = row.get("unit")
    value = row.get("extracted_value")
    ref_min = row.get("ref_min")
    ref_max = row.get("ref_max")
    created_at = row.get("created_at")
    consultation_id = row.get("consultation_id")
    try:
        status = LabValueStatus(row.get("status"))
    except (ValueError, TypeError) as exc:
        raise ThirdPartyServiceError("Status hasil lab tersimpan tidak valid.") from exc
    if (
        not isinstance(test_name, str) or not test_name.strip()
        or not isinstance(loinc_code, str) or not loinc_code.strip()
        or not isinstance(unit, str) or not unit.strip()
        or not isinstance(created_at, str) or not created_at.strip()
        or (consultation_id is not None and not isinstance(consultation_id, str))
        or not all(_is_finite_number(v) for v in (value, ref_min, ref_max))
        or ref_min > ref_max
    ):
        raise ThirdPartyServiceError("Data hasil lab tersimpan tidak lengkap.")
    item = LabTestItem(
        test_name=test_name,
        loinc_code=loinc_code,
        extracted_value=float(value),
        unit=unit,
        ref_min=float(ref_min),
        ref_max=float(ref_max),
        status=status,
        is_panic=status == LabValueStatus.PANIC,
    )
    return (consultation_id, created_at), item


def _group_history_rows(user_id: str, rows: List[dict]) -> List[LabAnalysisResult]:
    """Kelompokkan baris per (consultation_id, created_at) menjadi satu analisis."""
    grouped_items: dict[Tuple[Optional[str], str], List[LabTestItem]] = {}
    for row in rows:
        key, item = _parse_history_row(row)
        grouped_items.setdefault(key, []).append(item)

    analyses = []
    for (consultation_id, created_at), items in grouped_items.items():
        abnormal_count = sum(item.status != LabValueStatus.NORMAL for item in items)
        panic_count = sum(item.is_panic for item in items)
        analyses.append(LabAnalysisResult(
            user_id=user_id,
            consultation_id=consultation_id,
            items=items,
            total_tests=len(items),
            abnormal_count=abnormal_count,
            panic_count=panic_count,
            clinical_summary="Riwayat hasil laboratorium tersimpan; bukan diagnosis.",
            has_panic_alert=panic_count > 0,
            created_at=created_at,
        ))
    return analyses

class SupabaseLabRepository(BaseLabRepository):
    """
    Implementasi repository rekam medis laboratorium berbasis Supabase PostgREST.
    Menyimpan baris hasil tes darah terstandardisasi LOINC ke tabel public.lab_records.
    """

    def __init__(self, client: SupabaseClient):
        self._client = client

    async def save_lab_records(
        self,
        user_id: str,
        consultation_id: Optional[str],
        records: List[LabTestItem],
        source_image_path: Optional[str] = None,
    ) -> List[str]:
        """
        Menyimpan batch item pemeriksaan laboratorium ke tabel lab_records.
        Hanya mengembalikan ID yang dikonfirmasi database; hasil yang gagal tersimpan tidak diberi ID palsu.
        """
        if not records:
            return []

        payloads = []
        for item in records:
            payload = {
                "user_id": user_id,
                "consultation_id": consultation_id,
                "test_name": item.test_name,
                "loinc_code": item.loinc_code,
                "extracted_value": item.extracted_value,
                "unit": item.unit,
                "ref_min": item.ref_min,
                "ref_max": item.ref_max,
                "status": item.status.value,
                "is_user_edited": False
            }
            if source_image_path:
                payload["source_image_path"] = source_image_path
            payloads.append(payload)

        try:
            res = await self._client.post("lab_records", payloads)
            if res and isinstance(res, list):
                ids = [str(row.get("id", "")) for row in res if row.get("id")]
                if len(ids) == len(records):
                    return ids
            raise ThirdPartyServiceError("Hasil lab belum berhasil disimpan. Periksa koneksi dan coba lagi.")
        except ThirdPartyServiceError:
            raise
        except Exception as e:
            raise ThirdPartyServiceError("Hasil lab belum berhasil disimpan. Periksa koneksi dan coba lagi.") from e

    async def attach_patient_summary(self, record_ids: List[str], patient_summary: dict) -> None:
        """Simpan penjelasan awam scan pada baris-barisnya agar catatan SOAP memuat teks yang sama. Gagal = diabaikan."""
        if not record_ids or not patient_summary:
            return
        try:
            await self._client.patch(
                "lab_records", {"id": f"in.({','.join(record_ids)})"}, {"patient_summary": patient_summary}
            )
        except Exception as exc:  # penjelasan tambahan tidak boleh menggagalkan hasil lab
            logger.warning("Penjelasan lab tidak tersimpan (%s).", type(exc).__name__)

    async def get_user_lab_history(
        self,
        user_id: str,
        limit: int = 10
    ) -> List[LabAnalysisResult]:
        """Mengambil riwayat item lab pasien terbaru dari Supabase."""
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Riwayat lab sementara tidak tersedia.")
        params = {
            "user_id": f"eq.{user_id}",
            "order": "created_at.desc",
            "limit": str(limit * 5)
        }
        try:
            res = await self._client.get("lab_records", params)
            if not isinstance(res, list) or any(not isinstance(row, dict) for row in res):
                raise ThirdPartyServiceError("Respons riwayat lab tidak valid.")
            if not res:
                return []
            return _group_history_rows(user_id, res)[:limit]
        except ThirdPartyServiceError:
            raise
        except Exception as exc:
            logger.warning("Pembacaan riwayat lab gagal (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("Riwayat lab sementara tidak tersedia.") from exc
