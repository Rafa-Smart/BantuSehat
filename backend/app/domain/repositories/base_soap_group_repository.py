from abc import ABC, abstractmethod
from typing import Any, Optional


class BaseSoapGroupRepository(ABC):
    """Grup SOAP milik pasien dan keanggotaan rekam di dalamnya.

    Nilai teks (nama grup, judul rekam) diterima dan dikembalikan dalam bentuk ciphertext;
    enkripsi dan dekripsi dilakukan di lapisan use case.
    """

    async def delete_group(self, group_id: str, patient_id: str) -> bool:
        """Hapus grup; rekam anggotanya tidak ikut terhapus dan kembali tanpa grup."""
        raise NotImplementedError

    @abstractmethod
    async def create_group(self, patient_id: str, name_ciphertext: str) -> dict[str, Any]: ...

    @abstractmethod
    async def list_groups(self, patient_id: str) -> list[dict[str, Any]]: ...

    @abstractmethod
    async def get_group(self, group_id: str, patient_id: str) -> Optional[dict[str, Any]]: ...

    @abstractmethod
    async def rename_group(self, group_id: str, patient_id: str, name_ciphertext: str) -> bool: ...

    @abstractmethod
    async def list_memberships(self, patient_id: str) -> list[dict[str, Any]]: ...

    @abstractmethod
    async def set_membership(
        self,
        record_id: str,
        group_id: str,
        patient_id: str,
        title_ciphertext: Optional[str],
    ) -> dict[str, Any]: ...

    @abstractmethod
    async def set_membership_title(
        self, record_id: str, patient_id: str, title_ciphertext: str
    ) -> bool: ...
