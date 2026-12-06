from typing import Sequence

from app.domain.repositories.base_patient_account_repository import (
    BasePatientAccountRepository,
)
from app.infrastructure.database.supabase_client import SupabaseClient


class SupabasePatientAccountRepository(BasePatientAccountRepository):
    BUCKET = "medical-scans"

    def __init__(self, client: SupabaseClient):
        self._client = client

    async def list_medical_scan_paths(self, user_id: str) -> Sequence[str]:
        return await self._client.list_owned_storage_objects(self.BUCKET, user_id)

    async def delete_medical_scan_paths(self, paths: Sequence[str]) -> None:
        await self._client.delete_storage_objects(self.BUCKET, list(paths))

    async def delete_soap_shares_and_doctor_copies(self, user_id: str) -> None:
        await self._client.delete("doctor_soap_copies", {"patient_id": f"eq.{user_id}"})
        await self._client.delete("soap_shares", {"patient_id": f"eq.{user_id}"})

    async def delete_auth_user(self, user_id: str) -> None:
        await self._client.delete_auth_user(user_id)
