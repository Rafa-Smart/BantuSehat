from abc import ABC, abstractmethod
from typing import List, Optional
from app.domain.entities.screening_record import ScreeningRecord, ScreeningRecordFilter


class BaseScreeningRepository(ABC):
    """Abstraksi repositori data skrining mandiri pasien."""

    @abstractmethod
    async def save_record(self, record: ScreeningRecord) -> ScreeningRecord:
        """Menyimpan satu rekam skrining mandiri ke database."""
        pass

    @abstractmethod
    async def get_records(self, filter_params: ScreeningRecordFilter) -> List[ScreeningRecord]:
        """Mengambil daftar riwayat rekam skrining mandiri berdasarkan filter."""
        pass

    @abstractmethod
    async def get_record_by_id(self, record_id: str, user_id: str) -> Optional[ScreeningRecord]:
        """Mengambil detail satu rekam skrining mandiri berdasarkan ID dan pemilik akun."""
        pass

    @abstractmethod
    async def delete_record(self, record_id: str, user_id: str) -> bool:
        """Menghapus satu rekam skrining mandiri (Hak Penghapusan / UU PDP)."""
        pass
