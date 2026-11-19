from abc import ABC, abstractmethod
from typing import Optional

from app.domain.entities.patient_consent import PatientConsent


class BasePatientConsentRepository(ABC):
    @abstractmethod
    async def get_current_consent(
        self, user_id: str, notice_version: str
    ) -> Optional[PatientConsent]:
        """Return the user's acceptance event for the active notice version."""

    @abstractmethod
    async def record_consent(
        self, user_id: str, notice_version: str
    ) -> PatientConsent:
        """Persist an immutable, versioned acceptance event."""

    @abstractmethod
    async def record_withdrawal(self, user_id: str, notice_version: str) -> None:
        """Persist withdrawal after an active consent event."""
