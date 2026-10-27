from abc import ABC, abstractmethod
from typing import List, Optional
from app.domain.entities.wound_record import WoundScanRecord

class BaseWoundRepository(ABC):
    """Kontrak murni antarmuka penyimpanan rekam analisis luka ke Supabase (public.wound_records)."""

    @abstractmethod
    async def save_wound_record(self, record: WoundScanRecord) -> str:
        """Menyimpan data rekam luka dan mengembalikan record ID."""
        pass

    @abstractmethod
    async def get_wound_record_by_id(self, record_id: str) -> Optional[WoundScanRecord]:
        """Mengambil data luka berdasarkan ID unik."""
        pass

    @abstractmethod
    async def list_user_wound_records(self, user_id: str, limit: int = 20) -> List[WoundScanRecord]:
        """Mengambil riwayat luka pasien untuk pemantauan fase penyembuhan berkelanjutan."""
        pass
