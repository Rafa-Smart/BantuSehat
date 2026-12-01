import logging
from typing import Any, Dict, List, Optional
from app.domain.entities.doctor_handshake import DoctorHandshakeSession, HandshakeStatus
from app.domain.repositories.base_doctor_handshake_repository import BaseDoctorHandshakeRepository
from app.infrastructure.database.supabase_client import SupabaseClient
from app.core.errors import ThirdPartyServiceError

logger = logging.getLogger(__name__)


class SupabaseDoctorHandshakeRepository(BaseDoctorHandshakeRepository):
    """Persist handshake sessions in Supabase so patient and doctor share the same session."""

    def __init__(self, client: Optional[SupabaseClient] = None):
        self._client = client or SupabaseClient()

    async def _patch_required(
        self, session_id: str, payload: Dict[str, Any], *, status: Optional[str] = None
    ) -> None:
        params = {"id": f"eq.{session_id}"}
        if status:
            params["status"] = f"eq.{status}"
        try:
            rows = await self._client.patch(
                "patient_doctor_handshakes", params, payload
            )
        except Exception as exc:
            logger.warning("Supabase handshake update failed (%s)", type(exc).__name__)
            raise ThirdPartyServiceError("Perubahan sesi dokter gagal disimpan.") from exc
        if not isinstance(rows, list) or not rows:
            raise ThirdPartyServiceError("Sesi dokter tidak lagi tersedia untuk diperbarui.")

    def _row_to_entity(self, row: Dict[str, Any]) -> DoctorHandshakeSession:
        return DoctorHandshakeSession(
            id=str(row["id"]),
            patient_id=str(row["patient_id"]),
            pin_hash=str(row["pin_hash"]),
            pin_salt=str(row["pin_salt"]),
            encrypted_soap_payload=row.get("encrypted_soap_payload") or {},
            failed_attempts=int(row.get("failed_attempts", 0)),
            prescribed_medications=row.get("prescribed_medications"),
            doctor_notes=row.get("doctor_notes"),
            status=HandshakeStatus(row.get("status", "pending")),
            created_at=str(row.get("created_at")),
            expires_at=str(row.get("expires_at")),
        )

    async def create_session(self, session: DoctorHandshakeSession) -> DoctorHandshakeSession:
        if not getattr(self._client, "is_configured", False):
            raise ThirdPartyServiceError("Handshake memerlukan penyimpanan Supabase yang aktif.")
        payload = {
            "id": session.id,
            "patient_id": session.patient_id,
            "pin_hash": session.pin_hash,
            "pin_salt": session.pin_salt,
            "failed_attempts": session.failed_attempts,
            "encrypted_soap_payload": session.encrypted_soap_payload,
            "prescribed_medications": session.prescribed_medications,
            "doctor_notes": session.doctor_notes,
            "status": session.status.value,
            "created_at": session.created_at,
            "expires_at": session.expires_at,
        }
        try:
            rows = await self._client.post("patient_doctor_handshakes", payload)
        except Exception as exc:
            logger.warning("Supabase handshake insert failed (%s)", type(exc).__name__)
            raise ThirdPartyServiceError("Sesi dokter gagal disimpan. Silakan coba lagi.") from exc
        if not isinstance(rows, list) or not rows:
            raise ThirdPartyServiceError("Sesi dokter tidak dikonfirmasi oleh penyimpanan.")
        return session

    async def get_session_by_id(self, session_id: str) -> Optional[DoctorHandshakeSession]:
        if not getattr(self._client, "is_configured", False):
            raise ThirdPartyServiceError("Handshake memerlukan penyimpanan Supabase yang aktif.")
        try:
            res = await self._client.get("patient_doctor_handshakes", {"id": f"eq.{session_id}", "limit": "1"})
        except Exception as exc:
            logger.warning("Supabase handshake fetch failed (%s)", type(exc).__name__)
            raise ThirdPartyServiceError("Sesi dokter tidak dapat dibaca dari penyimpanan.") from exc
        if not isinstance(res, list) or not res:
            return None
        return self._row_to_entity(res[0])

    async def record_failed_attempt(
        self, session_id: str, new_count: int, auto_burn: bool = False
    ) -> Optional[DoctorHandshakeSession]:
        # Compare-and-swap the counter so simultaneous guesses cannot overwrite one
        # another and evade the five-attempt lockout.
        for _ in range(8):
            existing = await self.get_session_by_id(session_id)
            if not existing or existing.status != HandshakeStatus.PENDING:
                return existing
            count = existing.failed_attempts + 1
            burned = count >= 5
            new_status = HandshakeStatus.EXPIRED if burned else existing.status
            try:
                rows = await self._client.patch(
                    "patient_doctor_handshakes",
                    {
                        "id": f"eq.{session_id}",
                        "status": f"eq.{HandshakeStatus.PENDING.value}",
                        "failed_attempts": f"eq.{existing.failed_attempts}",
                    },
                    {"failed_attempts": count, "status": new_status.value},
                )
            except Exception as exc:
                logger.warning("Supabase PIN attempt update failed (%s)", type(exc).__name__)
                raise ThirdPartyServiceError("Percobaan PIN gagal dicatat.") from exc
            if isinstance(rows, list) and rows:
                return DoctorHandshakeSession(
                    id=existing.id,
                    patient_id=existing.patient_id,
                    pin_hash=existing.pin_hash,
                    pin_salt=existing.pin_salt,
                    encrypted_soap_payload=existing.encrypted_soap_payload,
                    failed_attempts=count,
                    prescribed_medications=existing.prescribed_medications,
                    doctor_notes=existing.doctor_notes,
                    status=new_status,
                    created_at=existing.created_at,
                    expires_at=existing.expires_at,
                )
        raise ThirdPartyServiceError("Sesi PIN sedang diperbarui. Coba lagi.")

    async def claim_session(self, session_id: str) -> Optional[DoctorHandshakeSession]:
        existing = await self.get_session_by_id(session_id)
        if not existing:
            return None

        updated = DoctorHandshakeSession(
            id=existing.id,
            patient_id=existing.patient_id,
            pin_hash=existing.pin_hash,
            pin_salt=existing.pin_salt,
            encrypted_soap_payload=existing.encrypted_soap_payload,
            failed_attempts=existing.failed_attempts,
            prescribed_medications=existing.prescribed_medications,
            doctor_notes=existing.doctor_notes,
            status=HandshakeStatus.CLAIMED,
            created_at=existing.created_at,
            expires_at=existing.expires_at,
        )
        await self._patch_required(
            session_id,
            {"status": HandshakeStatus.CLAIMED.value},
            status=HandshakeStatus.PENDING.value,
        )
        return updated

    async def complete_session(
        self,
        session_id: str,
        prescribed_medications: Optional[List[Dict[str, Any]]] = None,
        doctor_notes: Optional[str] = None,
    ) -> Optional[DoctorHandshakeSession]:
        existing = await self.get_session_by_id(session_id)
        if not existing:
            return None

        updated = DoctorHandshakeSession(
            id=existing.id,
            patient_id=existing.patient_id,
            pin_hash=existing.pin_hash,
            pin_salt=existing.pin_salt,
            encrypted_soap_payload=existing.encrypted_soap_payload,
            failed_attempts=existing.failed_attempts,
            prescribed_medications=prescribed_medications,
            doctor_notes=doctor_notes,
            status=HandshakeStatus.COMPLETED,
            created_at=existing.created_at,
            expires_at=existing.expires_at,
        )
        await self._patch_required(session_id, {
            "status": HandshakeStatus.COMPLETED.value,
            "prescribed_medications": prescribed_medications,
            "doctor_notes": doctor_notes,
        }, status=HandshakeStatus.CLAIMED.value)
        return updated

    async def mark_expired(self, session_id: str) -> Optional[DoctorHandshakeSession]:
        existing = await self.get_session_by_id(session_id)
        if not existing:
            return None

        updated = DoctorHandshakeSession(
            id=existing.id,
            patient_id=existing.patient_id,
            pin_hash=existing.pin_hash,
            pin_salt=existing.pin_salt,
            encrypted_soap_payload=existing.encrypted_soap_payload,
            failed_attempts=existing.failed_attempts,
            prescribed_medications=existing.prescribed_medications,
            doctor_notes=existing.doctor_notes,
            status=HandshakeStatus.EXPIRED,
            created_at=existing.created_at,
            expires_at=existing.expires_at,
        )
        await self._patch_required(session_id, {"status": HandshakeStatus.EXPIRED.value})
        return updated
