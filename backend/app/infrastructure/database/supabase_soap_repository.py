from typing import Dict, Any, List, Optional
from app.core.encryption import DataEncryptor
from app.domain.entities.soap_record import SoapMedicalRecord
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.domain.services.soap_integrity import calculate_soap_integrity_hash
from app.infrastructure.database import soap_payload_codec
from app.infrastructure.database.soap_record_store import SoapRecordStore
from app.infrastructure.database.soap_source_reader import SoapSourceReader


class SupabaseSoapRepository(BaseSoapRepository):
    """
    Repositori pengumpul data multimodal (Profil, Konsultasi, Lab, Kulit, Luka)
    dari Supabase PostgREST. Penyimpanan in-memory hanya untuk adapter test yang
    dibuat eksplisit tanpa client; runtime aplikasi selalu memasang SupabaseClient.

    Fasad tipis: pembacaan sumber ada di SoapSourceReader, penyimpanan di
    SoapRecordStore, dan serialisasi/validasi payload di soap_payload_codec.
    """
    _SHARED_SOAP_RECORDS: Dict[str, SoapMedicalRecord] = {}

    def __init__(self, supabase_client=None, encryptor: Optional[DataEncryptor] = None):
        self.supabase = supabase_client
        self.encryptor = encryptor
        self.local_soap_records = self._SHARED_SOAP_RECORDS

    def _reader(self) -> SoapSourceReader:
        return SoapSourceReader(self.supabase, self.encryptor)

    def _store(self) -> SoapRecordStore:
        return SoapRecordStore(self.supabase, self.encryptor, self.local_soap_records)

    async def get_patient_profile(self, user_id: str) -> Dict[str, Any]:
        return await self._reader().get_patient_profile(user_id)

    async def get_consultation_full_data(
        self, user_id: str, consultation_id: str
    ) -> Optional[Dict[str, Any]]:
        """Ambil sesi konsultasi lengkap dengan percakapan pasien dan AI (maks 100 pesan)."""
        return await self._reader().get_consultation_full_data(user_id, consultation_id)

    async def get_consultation_data(
        self, user_id: str, consultation_id: str
    ) -> Optional[Dict[str, Any]]:
        return await self._reader().get_consultation_data(user_id, consultation_id)

    async def get_patient_lab_records(
        self, user_id: str, consultation_id: Optional[str] = None,
        record_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        return await self._reader().get_patient_lab_records(user_id, consultation_id, record_ids)

    async def get_patient_skin_records(
        self, user_id: str, consultation_id: Optional[str] = None,
        record_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        return await self._reader().get_patient_skin_records(user_id, consultation_id, record_ids)

    async def get_patient_wound_records(
        self, user_id: str, consultation_id: Optional[str] = None,
        record_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        return await self._reader().get_patient_wound_records(user_id, consultation_id, record_ids)

    async def get_latest_screening_record(self, user_id: str) -> Optional[Dict[str, Any]]:
        return await self._reader().get_latest_screening_record(user_id)

    async def get_screening_record_by_id(
        self, user_id: str, record_id: str
    ) -> Optional[Dict[str, Any]]:
        return await self._reader().get_screening_record_by_id(user_id, record_id)

    async def get_patient_measurements(
        self, user_id: str, limit: int = 20
    ) -> List[Dict[str, Any]]:
        return await self._reader().get_patient_measurements(user_id, limit)

    async def get_measurements_by_ids(
        self, user_id: str, record_ids: List[str]
    ) -> List[Dict[str, Any]]:
        return await self._reader().get_measurements_by_ids(user_id, record_ids)

    async def get_patient_reminders(
        self, user_id: str, limit: int = 10
    ) -> List[Dict[str, Any]]:
        return await self._reader().get_patient_reminders(user_id, limit)

    async def save_soap_record(self, record: SoapMedicalRecord) -> str:
        return await self._store().save(record)

    async def update_soap_record(self, record: SoapMedicalRecord) -> str:
        """Perbarui record_payload terenkripsi dan hash integritas untuk SOAP milik user."""
        return await self._store().update(record)

    async def get_soap_record(self, record_id: str) -> Optional[SoapMedicalRecord]:
        return await self._store().get(record_id)

    async def delete_soap_record(self, record_id: str, user_id: str) -> bool:
        return await self._store().delete(record_id, user_id)

    async def list_soap_records(self, user_id: str, limit: int = 50) -> List[SoapMedicalRecord]:
        return await self._store().list_records(user_id, limit)

    def _to_jsonable(self, value: Any) -> Any:
        return soap_payload_codec.to_jsonable(value)

    def _from_jsonable(self, payload: Dict[str, Any]) -> SoapMedicalRecord:
        return soap_payload_codec.from_jsonable(payload)

    @staticmethod
    def _validate_soap_payload(payload: Dict[str, Any]) -> None:
        soap_payload_codec.validate_soap_payload(payload)

    def _calculate_integrity_hash(self, record: SoapMedicalRecord) -> str:
        return calculate_soap_integrity_hash(record)
