from abc import ABC, abstractmethod
from typing import List, Optional
from app.domain.entities.medicine import Medicine

class BaseMedicineRepository(ABC):
    @abstractmethod
    async def search_by_keyword(self, query: str, limit: int = 10) -> List[Medicine]:
        """Pencarian obat berbasis Full-Text Search (kata kunci / merk / indikasi)."""
        pass

    @abstractmethod
    async def get_by_id(self, medicine_id: int) -> Optional[Medicine]:
        """Mengambil detail obat berdasarkan ID."""
        pass

    @abstractmethod
    async def get_by_category(self, drug_class: str, limit: int = 20) -> List[Medicine]:
        """Mengambil obat berdasarkan golongan BPOM (Bebas / Terbatas / Keras)."""
        pass

    async def list_verified(self, limit: int = 50) -> List[Medicine]:
        """Mengambil daftar obat terverifikasi untuk katalog awal (tanpa kata kunci)."""
        return []

