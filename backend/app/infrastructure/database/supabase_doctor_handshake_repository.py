import logging
from typing import Any, Dict, List, Optional
from app.domain.entities.doctor_handshake import DoctorHandshakeSession, HandshakeStatus
from app.domain.repositories.base_doctor_handshake_repository import BaseDoctorHandshakeRepository
from app.infrastructure.database.supabase_client import SupabaseClient

logger = logging.getLogger(__name__)


class SupabaseDoctorHandshakeRepository(BaseDoctorHandshakeRepository):
    """Repository implementation for Doctor Handshake sessions with PostgREST & in-memory fallback."""

    def __init__(self, client: Optional[SupabaseClient] = None):
        self._client = client or SupabaseClient()
        self._in_memory_store: Dict[str, DoctorHandshakeSession] = {}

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
        self._in_memory_store[session.id] = session
        if getattr(self._client, "is_configured", False):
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
                await self._client.post("patient_doctor_handshakes", payload)
            except Exception as e:
                logger.warning("Supabase handshake insert fallback to in-memory (%s)", type(e).__name__)
        return session

    async def get_session_by_id(self, session_id: str) -> Optional[DoctorHandshakeSession]:
        if session_id in self._in_memory_store:
            return self._in_memory_store[session_id]

        if getattr(self._client, "is_configured", False):
            try:
                res = await self._client.get("patient_doctor_handshakes", {"id": f"eq.{session_id}", "limit": "1"})
                if res and isinstance(res, list) and len(res) > 0:
                    entity = self._row_to_entity(res[0])
                    self._in_memory_store[session_id] = entity
                    return entity
            except Exception as e:
                logger.warning("Supabase handshake fetch fallback (%s)", type(e).__name__)
        return None

    async def record_failed_attempt(
        self, session_id: str, new_count: int, auto_burn: bool = False
    ) -> Optional[DoctorHandshakeSession]:
        existing = await self.get_session_by_id(session_id)
        if not existing:
            return None

        new_status = HandshakeStatus.EXPIRED if auto_burn else existing.status
        updated = DoctorHandshakeSession(
            id=existing.id,
            patient_id=existing.patient_id,
            pin_hash=existing.pin_hash,
            pin_salt=existing.pin_salt,
            encrypted_soap_payload=existing.encrypted_soap_payload,
            failed_attempts=new_count,
            prescribed_medications=existing.prescribed_medications,
            doctor_notes=existing.doctor_notes,
            status=new_status,
            created_at=existing.created_at,
            expires_at=existing.expires_at,
        )
        self._in_memory_store[session_id] = updated

        if getattr(self._client, "is_configured", False):
            try:
                patch_payload = {
                    "failed_attempts": new_count,
                    "status": new_status.value,
                }
                await self._client.patch("patient_doctor_handshakes", {"id": f"eq.{session_id}"}, patch_payload)
            except Exception as e:
                logger.warning("Supabase handshake failed_attempt patch fallback (%s)", type(e).__name__)
        return updated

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
        self._in_memory_store[session_id] = updated

        if getattr(self._client, "is_configured", False):
            try:
                await self._client.patch(
                    "patient_doctor_handshakes",
                    {"id": f"eq.{session_id}"},
                    {"status": HandshakeStatus.CLAIMED.value},
                )
            except Exception as e:
                logger.warning("Supabase handshake claim patch fallback (%s)", type(e).__name__)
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
        self._in_memory_store[session_id] = updated

        if getattr(self._client, "is_configured", False):
            try:
                patch_payload = {
                    "status": HandshakeStatus.COMPLETED.value,
                    "prescribed_medications": prescribed_medications,
                    "doctor_notes": doctor_notes,
                }
                await self._client.patch("patient_doctor_handshakes", {"id": f"eq.{session_id}"}, patch_payload)
            except Exception as e:
                logger.warning("Supabase handshake complete patch fallback (%s)", type(e).__name__)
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
        self._in_memory_store[session_id] = updated

        if getattr(self._client, "is_configured", False):
            try:
                await self._client.patch(
                    "patient_doctor_handshakes",
                    {"id": f"eq.{session_id}"},
                    {"status": HandshakeStatus.EXPIRED.value},
                )
            except Exception as e:
                logger.warning("Supabase handshake mark_expired patch fallback (%s)", type(e).__name__)
        return updated
