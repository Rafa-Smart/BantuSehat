from abc import ABC, abstractmethod
from typing import List, Optional
from app.domain.entities.lab_record import LabTestItem, LabAnalysisResult

class BaseLabRepository(ABC):
    """
    Kontrak murni repository hasil laboratorium (Pure Domain Interface).
    Memisahkan abstraksi penyimpanan rekam medis lab dari database Supabase.
    """

    @abstractmethod
    async def save_lab_records(
        self,
        user_id: str,
        consultation_id: Optional[str],
        records: List[LabTestItem],
        source_image_path: Optional[str] = None,
    ) -> List[str]:
        """Menyimpan daftar item hasil tes laboratorium ke database (opsional dengan path foto sumber)."""
        pass

    @abstractmethod
    async def get_user_lab_history(
        self,
        user_id: str,
        limit: int = 10
    ) -> List[LabAnalysisResult]:
        """Mengambil riwayat hasil laboratorium milik pasien."""
        pass
