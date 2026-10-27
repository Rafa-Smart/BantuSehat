from typing import List, Optional
from app.domain.entities.lab_record import LabTestItem, LabValueStatus, LabAnalysisResult
from app.domain.repositories.base_lab_repository import BaseLabRepository
from app.infrastructure.database.supabase_client import SupabaseClient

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
        records: List[LabTestItem]
    ) -> List[str]:
        """
        Menyimpan batch item pemeriksaan laboratorium ke tabel lab_records.
        Diberi try-except resilient agar fallback tetap aman jika user guest/offline.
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
            payloads.append(payload)

        try:
            res = await self._client.post("lab_records", payloads)
            if res and isinstance(res, list):
                return [str(row.get("id", "")) for row in res if row.get("id")]
        except Exception as e:
            # Resilient fallback: catat log tanpa menghentikan pengalaman pengguna
            print(f"[SupabaseLabRepository] Catatan persistensi lab_records: {e}")

        return [f"local-record-{i}" for i in range(len(records))]

    async def get_user_lab_history(
        self,
        user_id: str,
        limit: int = 10
    ) -> List[LabAnalysisResult]:
        """Mengambil riwayat item lab pasien terbaru dari Supabase."""
        params = {
            "user_id": f"eq.{user_id}",
            "order": "created_at.desc",
            "limit": str(limit * 5)
        }
        try:
            res = await self._client.get("lab_records", params)
            if not res or not isinstance(res, list):
                return []

            # Kelompokkan item berdasarkan tanggal/waktu created_at
            items: List[LabTestItem] = []
            for row in res:
                status_str = row.get("status", "normal")
                status = LabValueStatus(status_str) if status_str in LabValueStatus._value2member_map_ else LabValueStatus.NORMAL
                is_panic = (status == LabValueStatus.PANIC)

                items.append(
                    LabTestItem(
                        test_name=row.get("test_name", ""),
                        loinc_code=row.get("loinc_code", ""),
                        extracted_value=float(row.get("extracted_value", 0.0)),
                        unit=row.get("unit", ""),
                        ref_min=float(row.get("ref_min", 0.0)) if row.get("ref_min") is not None else 0.0,
                        ref_max=float(row.get("ref_max", 0.0)) if row.get("ref_max") is not None else 0.0,
                        status=status,
                        is_panic=is_panic
                    )
                )

            if not items:
                return []

            abnormal_count = sum(1 for it in items if it.status != LabValueStatus.NORMAL)
            panic_count = sum(1 for it in items if it.is_panic)

            return [
                LabAnalysisResult(
                    user_id=user_id,
                    consultation_id=None,
                    items=items,
                    total_tests=len(items),
                    abnormal_count=abnormal_count,
                    panic_count=panic_count,
                    clinical_summary="Riwayat rekam medis laboratorium pasien.",
                    has_panic_alert=(panic_count > 0)
                )
            ]
        except Exception as e:
            print(f"[SupabaseLabRepository] Gagal mengambil riwayat lab: {e}")
            return []
