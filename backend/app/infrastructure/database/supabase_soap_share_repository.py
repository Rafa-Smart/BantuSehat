from datetime import datetime, timezone
from typing import Any, Optional
from uuid import NAMESPACE_URL, uuid5

from app.core.encryption import DataEncryptor, EncryptionError
from app.core.errors import ThirdPartyServiceError
from app.domain.services.share_expiry import is_share_expired
from app.domain.repositories.base_soap_share_repository import BaseSoapShareRepository

DEFAULT_SHARE_OPTIONS = {
    "include_address": False,
    "include_phone": False,
    "include_emergency_contact": False,
    "include_nik": False,
}


class SupabaseSoapShareRepository(BaseSoapShareRepository):
    def __init__(self, client, encryptor: Optional[DataEncryptor] = None):
        self.client = client
        self.encryptor = encryptor

    def _ready(self):
        if not self.client.is_configured:
            raise ThirdPartyServiceError("Penyimpanan berbagi SOAP belum dikonfigurasi.")

    async def _query(self, operation: str, *args):
        try:
            return await getattr(self.client, operation)(*args)
        except Exception as exc:
            raise ThirdPartyServiceError("Penyimpanan berbagi SOAP sementara tidak tersedia.") from exc

    async def active_for_record(self, record_id: str, patient_id: str) -> dict[str, Any] | None:
        self._ready()
        rows = await self._query(
            "get",
            "soap_shares",
            {"record_id": f"eq.{record_id}", "patient_id": f"eq.{patient_id}", "revoked_at": "is.null", "limit": "1"},
        )
        return rows[0] if rows else None

    async def create(
        self,
        record_id: str,
        patient_id: str,
        token_hash: str,
        share_options: dict[str, bool] | None = None,
    ) -> dict[str, Any]:
        self._ready()
        options = {**DEFAULT_SHARE_OPTIONS, **{k: bool(v) for k, v in (share_options or {}).items() if k in DEFAULT_SHARE_OPTIONS}}
        rows = await self._query(
            "post",
            "soap_shares",
            {
                "record_id": record_id,
                "patient_id": patient_id,
                "token_hash": token_hash,
                "share_options": options,
            },
        )
        if not rows:
            raise ThirdPartyServiceError("Tautan SOAP gagal dibuat.")
        return rows[0]

    async def by_token(self, token_hash: str) -> dict[str, Any] | None:
        self._ready()
        rows = await self._query(
            "get",
            "soap_shares",
            {"token_hash": f"eq.{token_hash}", "revoked_at": "is.null", "limit": "1"},
        )
        if not rows or is_share_expired(rows[0]):
            return None
        return rows[0]

    async def revoke(self, share_id: str, patient_id: str) -> bool:
        self._ready()
        rows = await self._query(
            "patch",
            "soap_shares",
            {"id": f"eq.{share_id}", "patient_id": f"eq.{patient_id}", "revoked_at": "is.null"},
            {"revoked_at": datetime.now(timezone.utc).isoformat()},
        )
        return bool(rows)

    async def patient_avatar_url(self, user_id: str) -> str | None:
        """Foto profil komunitas pasien (bucket publik); None bila belum ada."""
        self._ready()
        rows = await self._query(
            "get", "community_members", {"user_id": f"eq.{user_id}", "select": "avatar_path", "limit": "1"},
        )
        path = rows[0].get("avatar_path") if rows else None
        return f"{self.client.base_url}/storage/v1/object/public/community-media/{path}" if path else None

    async def doctor_role(self, user_id: str) -> str | None:
        self._ready()
        rows = await self._query(
            "get",
            "community_members",
            {"user_id": f"eq.{user_id}", "select": "role,doctor_status", "limit": "1"},
        )
        if not rows:
            return None
        role, status = rows[0].get("role"), rows[0].get("doctor_status")
        if role == "doctor" and status == "approved":
            return role
        if role == "doctor_applicant" and status == "pending":
            return role
        return None

    def _encrypt_snapshot(self, doctor_id: str, source_id: str, payload: dict[str, Any]) -> dict[str, Any]:
        if self.encryptor is None or not self.encryptor.is_configured:
            return payload
        try:
            token = self.encryptor.encrypt_json(payload, aad=f"doctor_copy:{doctor_id}:{source_id}")
        except EncryptionError as exc:
            raise ThirdPartyServiceError("Gagal mengenkripsi salinan SOAP dokter.") from exc
        return {"_encrypted": token}

    def _decrypt_snapshot(self, doctor_id: str, source_id: str, snapshot: Any) -> Any:
        if not isinstance(snapshot, dict):
            return snapshot
        token = snapshot.get("_encrypted")
        if not token:
            return snapshot
        if self.encryptor is None or not self.encryptor.is_configured:
            raise ThirdPartyServiceError("Kunci dekripsi salinan SOAP dokter tidak tersedia.")
        try:
            return self.encryptor.decrypt_json(token, aad=f"doctor_copy:{doctor_id}:{source_id}")
        except EncryptionError as exc:
            raise ThirdPartyServiceError("Salinan SOAP dokter terenkripsi tidak dapat dibuka.") from exc

    async def save_copy(
        self,
        doctor_id: str,
        source_id: str,
        payload: dict[str, Any],
        patient_id: str | None = None,
    ) -> dict[str, Any]:
        self._ready()
        copy_id = str(uuid5(NAMESPACE_URL, f"{doctor_id}:{source_id}"))
        existing = await self._query("get", "doctor_soap_copies", {"id": f"eq.{copy_id}", "limit": "1"})
        if existing:
            row = dict(existing[0])
            row["snapshot"] = self._decrypt_snapshot(doctor_id, source_id, row.get("snapshot"))
            return row

        stored_snapshot = self._encrypt_snapshot(doctor_id, source_id, payload)
        insert_body: dict[str, Any] = {
            "id": copy_id,
            "doctor_id": doctor_id,
            "source_record_id": source_id,
            "snapshot": stored_snapshot,
        }
        if patient_id:
            insert_body["patient_id"] = patient_id
        rows = await self._query("post", "doctor_soap_copies", insert_body)
        if not rows:
            raise ThirdPartyServiceError("Riwayat SOAP dokter gagal disimpan.")
        row = dict(rows[0])
        row["snapshot"] = payload
        return row

    async def list_copies(self, doctor_id: str) -> list[dict[str, Any]]:
        self._ready()
        rows = await self._query(
            "get",
            "doctor_soap_copies",
            {"doctor_id": f"eq.{doctor_id}", "order": "saved_at.desc", "limit": "100"},
        )
        decrypted: list[dict[str, Any]] = []
        for row in rows:
            item = dict(row)
            item["snapshot"] = self._decrypt_snapshot(doctor_id, str(item.get("source_record_id", "")), item.get("snapshot"))
            decrypted.append(item)
        return decrypted

    async def copied_source_ids(self, doctor_id: str) -> set[str]:
        self._ready()
        rows = await self._query(
            "get", "doctor_soap_copies",
            {"doctor_id": f"eq.{doctor_id}", "select": "source_record_id", "limit": "200"},
        )
        return {str(row.get("source_record_id")) for row in rows}

    async def doctor_patient_shares(self, doctor_id: str, patient_id: str) -> list[dict[str, Any]]:
        self._ready()
        return await self._query(
            "get", "soap_session_shares",
            {"doctor_id": f"eq.{doctor_id}", "patient_id": f"eq.{patient_id}", "order": "sent_at.desc", "limit": "30"},
        )

    async def appointment(self, appointment_id: str) -> dict[str, Any] | None:
        self._ready()
        rows = await self._query("get", "consultation_appointments", {"id": f"eq.{appointment_id}", "limit": "1"})
        return rows[0] if rows else None

    async def slot(self, slot_id: str) -> dict[str, Any] | None:
        self._ready()
        rows = await self._query("get", "doctor_slots", {"id": f"eq.{slot_id}", "limit": "1"})
        return rows[0] if rows else None

    async def send_to_session(self, appointment_id: str, record_id: str, patient_id: str, doctor_id: str) -> None:
        self._ready()
        await self._query(
            "upsert",
            "soap_session_shares",
            {"appointment_id": appointment_id, "record_id": record_id, "patient_id": patient_id, "doctor_id": doctor_id},
        )

    async def remove_from_session(self, appointment_id: str, record_id: str, patient_id: str) -> None:
        self._ready()
        await self._query(
            "delete",
            "soap_session_shares",
            {"appointment_id": f"eq.{appointment_id}", "record_id": f"eq.{record_id}", "patient_id": f"eq.{patient_id}"},
        )

    async def patient_display_name(self, user_id: str) -> str | None:
        self._ready()
        rows = await self._query(
            "get", "community_members", {"user_id": f"eq.{user_id}", "select": "display_name", "limit": "1"},
        )
        name = str(rows[0].get("display_name") or "").strip() if rows else ""
        return None if not name or name.startswith("Anggota ") else name

    async def session_records(self, appointment_id: str) -> list[dict[str, Any]]:
        self._ready()
        return await self._query(
            "get",
            "soap_session_shares",
            {"appointment_id": f"eq.{appointment_id}", "order": "sent_at.desc", "limit": "20"},
        )
