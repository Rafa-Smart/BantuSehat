from app.core.errors import ThirdPartyServiceError
from app.domain.entities.patient_consent import PatientConsent
from app.domain.repositories.base_patient_consent_repository import (
    BasePatientConsentRepository,
)
from app.infrastructure.database.supabase_client import SupabaseClient


class SupabasePatientConsentRepository(BasePatientConsentRepository):
    TABLE = "patient_privacy_consents"

    def __init__(self, client: SupabaseClient):
        self._client = client

    async def get_current_consent(
        self, user_id: str, notice_version: str
    ) -> PatientConsent | None:
        try:
            rows = await self._client.get(
                self.TABLE,
                {
                    "select": "notice_version,event_type,accepted_at",
                    "user_id": f"eq.{user_id}",
                    "notice_version": f"eq.{notice_version}",
                    "order": "accepted_at.desc,id.desc",
                    "limit": "1",
                },
            )
            if not rows:
                return None
            row = rows[0]
            accepted_at = row.get("accepted_at")
            if row.get("notice_version") != notice_version or not isinstance(accepted_at, str):
                raise ValueError("Invalid consent record")
            if row.get("event_type") == "withdrawn":
                return None
            if row.get("event_type") != "accepted":
                raise ValueError("Invalid consent event")
            return PatientConsent(notice_version=notice_version, accepted_at=accepted_at)
        except Exception as exc:
            raise ThirdPartyServiceError("Status persetujuan privasi belum dapat dibaca.") from exc

    async def record_consent(
        self, user_id: str, notice_version: str
    ) -> PatientConsent:
        try:
            rows = await self._client.post(
                self.TABLE,
                {
                    "user_id": user_id,
                    "notice_version": notice_version,
                    "event_type": "accepted",
                    "privacy_notice_accepted": True,
                    "health_data_processing_accepted": True,
                    "ai_processing_acknowledged": True,
                },
            )
            if not rows or not isinstance(rows[0], dict):
                raise ValueError("Consent event was not returned")
            accepted_at = rows[0].get("accepted_at")
            if rows[0].get("notice_version") != notice_version or not isinstance(accepted_at, str):
                raise ValueError("Invalid stored consent event")
            return PatientConsent(notice_version=notice_version, accepted_at=accepted_at)
        except Exception as exc:
            raise ThirdPartyServiceError("Persetujuan privasi belum dapat disimpan.") from exc

    async def record_withdrawal(self, user_id: str, notice_version: str) -> None:
        try:
            rows = await self._client.post(
                self.TABLE,
                {
                    "user_id": user_id,
                    "notice_version": notice_version,
                    "event_type": "withdrawn",
                },
            )
            if not rows or not isinstance(rows[0], dict) or rows[0].get("event_type") != "withdrawn":
                raise ValueError("Consent withdrawal was not returned")
        except Exception as exc:
            raise ThirdPartyServiceError("Penarikan persetujuan belum dapat disimpan.") from exc
