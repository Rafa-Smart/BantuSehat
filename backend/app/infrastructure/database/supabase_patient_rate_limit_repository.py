from uuid import UUID

from app.core.errors import ThirdPartyServiceError
from app.domain.repositories.base_patient_rate_limit_repository import (
    BasePatientRateLimitRepository,
)
from app.infrastructure.database.supabase_client import SupabaseClient


class SupabasePatientRateLimitRepository(BasePatientRateLimitRepository):
    ALLOWED_BUCKETS = {
        "triage_evaluate", "clinical_chat", "lab_scan", "lab_upload",
        "skin_scan", "wound_scan", "radar_nearby", "radar_geocode",
        "soap_preview", "soap_export", "pharmacy_search", "handshake_create",
        "reminder_sync", "telegram_phone", "telegram_link", "telegram_test",
        "sos_config", "sos_validate_phone", "sos_trigger",
        "dose_confirm", "dose_correct", "web_push_subscribe", "web_push_test",
        "skin_history", "wound_history", "soap_evidence_preview", "soap_save_ai",
        "measurement_write", "profile_write", "screening_write", "consent_write",
    }

    def __init__(self, client: SupabaseClient):
        self._client = client

    async def consume(
        self, user_id: str, bucket: str, per_minute: int, per_hour: int
    ) -> int:
        try:
            owner_id = str(UUID(user_id))
        except (TypeError, ValueError, AttributeError) as exc:
            raise ValueError("Identitas pasien tidak valid untuk pembatasan API.") from exc
        if bucket not in self.ALLOWED_BUCKETS or per_minute < 1 or per_hour < 1:
            raise ValueError("Kebijakan pembatasan API tidak valid.")
        if not self._client.is_configured:
            raise ThirdPartyServiceError("Pembatasan penggunaan API belum tersedia.")
        try:
            result = await self._client.rpc(
                "consume_patient_api_rate_limit",
                {
                    "p_user_id": owner_id,
                    "p_bucket": bucket,
                    "p_per_minute": per_minute,
                    "p_per_hour": per_hour,
                },
            )
        except Exception as exc:
            raise ThirdPartyServiceError(
                "Pembatasan penggunaan API belum dapat diperiksa."
            ) from exc
        if isinstance(result, bool) or not isinstance(result, int) or result < 0:
            raise ThirdPartyServiceError("Respons pembatasan penggunaan API tidak valid.")
        return result
