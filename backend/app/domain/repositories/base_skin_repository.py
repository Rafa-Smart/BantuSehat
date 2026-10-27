from abc import ABC, abstractmethod
from typing import List, Optional
from app.domain.entities.skin_record import SkinScanRecord

class BaseSkinRepository(ABC):
    """Kontrak antarmuka penyimpanan rekam medis lesi kulit ke Supabase."""

    @abstractmethod
    async def save_skin_record(self, record: SkinScanRecord) -> str:
        """Menyimpan satu entitas SkinScanRecord dan mengembalikan record ID."""
        pass

    @abstractmethod
    async def get_skin_record_by_id(self, record_id: str) -> Optional[SkinScanRecord]:
        """Mengambil data rekam medis kulit berdasarkan ID unik."""
        pass

    @abstractmethod
    async def list_user_skin_records(self, user_id: str, limit: int = 20) -> List[SkinScanRecord]:
        """Mengambil daftar riwayat rekam medis kulit milik seorang pengguna (untuk evaluasi evolusi / Evolving)."""
        pass
