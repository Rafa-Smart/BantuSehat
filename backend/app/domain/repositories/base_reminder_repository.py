from abc import ABC, abstractmethod
from typing import List, Optional
from app.domain.entities.patient_reminder import PatientReminder, PatientAdherenceLog

class BaseReminderRepository(ABC):
    @abstractmethod
    def upsert_reminders(self, patient_id: str, reminders: List[PatientReminder]) -> List[PatientReminder]:
        """Upsert batch of patient reminders in storage."""
        pass

    async def get_reminder_updated_at(self, patient_id: str, ids: List[str]) -> dict:
        """Peta id -> waktu ubah terakhir (ISO) di penyimpanan, untuk mendeteksi tulisan basi."""
        return {}

    @abstractmethod
    def append_adherence_logs(self, patient_id: str, logs: List[PatientAdherenceLog]) -> List[PatientAdherenceLog]:
        """Append adherence logs for patient."""
        pass

    @abstractmethod
    def get_active_reminders(self, patient_id: str) -> List[PatientReminder]:
        """Fetch all active reminders belonging to the patient."""
        pass

    @abstractmethod
    def get_adherence_history(self, patient_id: str, reminder_id: Optional[str] = None) -> List[PatientAdherenceLog]:
        """Fetch adherence logs for a patient, optionally filtered by reminder ID."""
        pass
