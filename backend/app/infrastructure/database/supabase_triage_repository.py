from typing import Optional
from app.domain.entities.triage import TriageFinding
from app.domain.repositories.base_triage_repository import BaseTriageRepository
from app.infrastructure.database.supabase_client import SupabaseClient

class SupabaseTriageRepository(BaseTriageRepository):
    """Menyimpan sesi anamnesis dan triage ke tabel consultations di Supabase."""
    def __init__(self, client: SupabaseClient):
        self._client = client

    async def save_triage_session(self, user_id: str, finding: TriageFinding) -> str:
        payload = {
            "user_id": user_id,
            "chief_complaint": finding.chief_complaint,
            "urgency": finding.urgency.value,
            "is_emergency": finding.is_emergency,
            "cited_sources": finding.cited_guidelines,
            "soap_note": {
                "subjective": finding.chief_complaint,
                "objective": None,
                "assessment": f"Triage urgency: {finding.urgency.value}",
                "plan": finding.recommended_action
            }
        }
        try:
            res = await self._client.post("consultations", payload)
            if res and isinstance(res, list) and len(res) > 0:
                return str(res[0].get("id", ""))
        except Exception as e:
            print(f"Catatan: Simpan konsultasi ke Supabase: {e}")
        return "local-mock-session"

    async def get_latest_session(self, user_id: str) -> Optional[TriageFinding]:
        params = {
            "user_id": f"eq.{user_id}",
            "order": "created_at.desc",
            "limit": "1"
        }
        try:
            res = await self._client.get("consultations", params)
            if res:
                row = res[0]
                return TriageFinding(
                    chief_complaint=row.get("chief_complaint", ""),
                    urgency=row.get("urgency", "green"),
                    is_emergency=bool(row.get("is_emergency", False)),
                    cited_guidelines=row.get("cited_sources", []),
                    recommended_action=row.get("soap_note", {}).get("plan", "")
                )
        except Exception as e:
            print(f"Error get_latest_session: {e}")
        return None
