from abc import ABC, abstractmethod
from typing import Any


class BaseSoapShareRepository(ABC):
    @abstractmethod
    async def active_for_record(self, record_id: str, patient_id: str) -> dict[str, Any] | None: ...

    @abstractmethod
    async def create(
        self,
        record_id: str,
        patient_id: str,
        token_hash: str,
        share_options: dict[str, bool] | None = None,
    ) -> dict[str, Any]: ...

    @abstractmethod
    async def by_token(self, token_hash: str) -> dict[str, Any] | None: ...

    @abstractmethod
    async def revoke(self, share_id: str, patient_id: str) -> bool: ...

    @abstractmethod
    async def doctor_role(self, user_id: str) -> str | None: ...

    @abstractmethod
    async def save_copy(
        self,
        doctor_id: str,
        source_id: str,
        payload: dict[str, Any],
        patient_id: str | None = None,
    ) -> dict[str, Any]: ...

    @abstractmethod
    async def list_copies(self, doctor_id: str) -> list[dict[str, Any]]: ...

    @abstractmethod
    async def appointment(self, appointment_id: str) -> dict[str, Any] | None: ...

    @abstractmethod
    async def slot(self, slot_id: str) -> dict[str, Any] | None: ...

    @abstractmethod
    async def send_to_session(self, appointment_id: str, record_id: str, patient_id: str, doctor_id: str) -> None: ...

    async def remove_from_session(self, appointment_id: str, record_id: str, patient_id: str) -> None:
        """Tarik SOAP yang pernah dikirim pasien ke konsultasi ini."""
        raise NotImplementedError

    async def patient_display_name(self, user_id: str) -> str | None:
        """Nama komunitas pasien; None bila belum diatur (masih nama bawaan)."""
        return None

    @abstractmethod
    async def session_records(self, appointment_id: str) -> list[dict[str, Any]]: ...

    async def copied_source_ids(self, doctor_id: str) -> set[str]:
        """ID SOAP asal yang sudah disalin dokter ke riwayatnya (untuk menandai "sudah disimpan")."""
        return {str(row.get("source_record_id")) for row in await self.list_copies(doctor_id)}

    async def doctor_patient_shares(self, doctor_id: str, patient_id: str) -> list[dict[str, Any]]:
        """Semua SOAP yang pasien kirim ke dokter ini di konsultasi mana pun (terbaru dulu)."""
        return []
