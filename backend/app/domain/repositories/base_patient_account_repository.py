from abc import ABC, abstractmethod
from typing import Sequence


class BasePatientAccountRepository(ABC):
    @abstractmethod
    async def list_medical_scan_paths(self, user_id: str) -> Sequence[str]:
        """List all objects owned by this patient in the private scan bucket."""

    @abstractmethod
    async def delete_medical_scan_paths(self, paths: Sequence[str]) -> None:
        """Delete listed private scan objects or raise without claiming success."""

    @abstractmethod
    async def delete_soap_shares_and_doctor_copies(self, user_id: str) -> None:
        """Delete active/inactive QR shares and saved doctor SOAP copies belonging to this patient."""

    @abstractmethod
    async def delete_auth_user(self, user_id: str) -> None:
        """Delete the Supabase Auth user; database foreign keys cascade patient data."""
