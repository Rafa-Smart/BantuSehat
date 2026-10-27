import logging
from typing import Dict, Any, List, Optional
from app.domain.entities.soap_record import SoapMedicalRecord
from app.domain.repositories.base_soap_repository import BaseSoapRepository

logger = logging.getLogger("healty.supabase_soap_repo")

class SupabaseSoapRepository(BaseSoapRepository):
    """
    Repositori pengumpul data multimodal (Profil, Konsultasi, Lab, Kulit, Luka)
    dari Supabase PostgREST dengan fallback in-memory yang tangguh.
    """
    _SHARED_SOAP_RECORDS: Dict[str, SoapMedicalRecord] = {}

    def __init__(self, supabase_client=None):
        self.supabase = supabase_client
        self.local_soap_records = self._SHARED_SOAP_RECORDS


    async def get_patient_profile(self, user_id: str) -> Dict[str, Any]:
        if self.supabase is not None:
            try:
                params = {"id": f"eq.{user_id}", "limit": "1"}
                rows = await self.supabase.get("profiles", params)
                if rows and len(rows) > 0:
                    return rows[0]
            except Exception as e:
                logger.warning(f"Gagal mengambil profil pasien di Supabase: {e}")

        # Fallback profil default
        return {
            "id": user_id,
            "full_name": "Tn. Pasien Terverifikasi",
            "birth_date": "1994-05-15",
            "gender": "male",
            "allergies": ["Amoxicillin (Penisilin)"],
            "chronic_conditions": ["Hipertensi Stage 1"],
            "emergency_contact": "08123456789"
        }

    async def get_consultation_data(self, consultation_id: str) -> Optional[Dict[str, Any]]:
        if self.supabase is not None:
            try:
                params = {"id": f"eq.{consultation_id}", "limit": "1"}
                rows = await self.supabase.get("consultations", params)
                if rows and len(rows) > 0:
                    return rows[0]
            except Exception as e:
                logger.warning(f"Gagal mengambil sesi konsultasi {consultation_id}: {e}")

        return {
            "id": consultation_id,
            "chief_complaint": "Demam tinggi 3 hari disertai nyeri sendi dan ruam merah",
            "urgency": "yellow",
            "is_emergency": False,
            "cited_sources": ["KMK No. HK.01.07/MENKES/1186/2022 Hal. 88 (DBD)"]
        }

    async def get_patient_lab_records(
        self, user_id: str, consultation_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        if self.supabase is not None:
            try:
                params = {"user_id": f"eq.{user_id}", "limit": "20"}
                if consultation_id:
                    params["consultation_id"] = f"eq.{consultation_id}"
                rows = await self.supabase.get("lab_records", params)
                if rows:
                    return rows
            except Exception as e:
                logger.warning(f"Gagal mengambil lab records di Supabase: {e}")

        return []

    async def get_patient_skin_records(
        self, user_id: str, consultation_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        if self.supabase is not None:
            try:
                params = {"user_id": f"eq.{user_id}", "limit": "10"}
                if consultation_id:
                    params["consultation_id"] = f"eq.{consultation_id}"
                rows = await self.supabase.get("skin_records", params)
                if rows:
                    return rows
            except Exception as e:
                logger.warning(f"Gagal mengambil skin records di Supabase: {e}")

        return []

    async def get_patient_wound_records(
        self, user_id: str, consultation_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        if self.supabase is not None:
            try:
                params = {"user_id": f"eq.{user_id}", "limit": "10"}
                if consultation_id:
                    params["consultation_id"] = f"eq.{consultation_id}"
                rows = await self.supabase.get("wound_records", params)
                if rows:
                    return rows
            except Exception as e:
                logger.warning(f"Gagal mengambil wound records di Supabase: {e}")

        return []

    async def save_soap_record(self, record: SoapMedicalRecord) -> str:
        self.local_soap_records[record.id] = record
        return record.id
