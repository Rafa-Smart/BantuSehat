from app.domain.repositories.base_patient_access_repository import BasePatientAccessRepository
from app.infrastructure.database.supabase_client import SupabaseClient


class SupabasePatientAccessRepository(BasePatientAccessRepository):
    def __init__(self, client: SupabaseClient):
        self.client = client

    async def owns_consultation(self, user_id: str, consultation_id: str) -> bool:
        rows = await self.client.get("consultations", {
            "id": f"eq.{consultation_id}", "user_id": f"eq.{user_id}",
            "select": "id", "limit": "1",
        })
        return bool(rows)
