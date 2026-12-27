import hmac
import logging
import re
from typing import Any, Dict, List, Optional

from app.core.encryption import DataEncryptor, EncryptionError
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.soap_record import SoapMedicalRecord
from app.domain.services.soap_integrity import calculate_soap_integrity_hash
from app.infrastructure.database.soap_payload_codec import from_jsonable, to_jsonable
from app.infrastructure.database.soap_rows import read_rows

logger = logging.getLogger("healty.supabase_soap_repo")

# Batas baris per pembacaan riwayat; grup SOAP memuat seluruh riwayat pasien hingga batas ini.
MAX_LIST_RECORDS = 500

_SHA256_HEX = r"[a-fA-F0-9]{64}"


def _hash_is_valid(stored_hash: Any, record: SoapMedicalRecord) -> bool:
    return (
        stored_hash == record.integrity_hash_sha256
        and isinstance(stored_hash, str)
        and re.fullmatch(_SHA256_HEX, stored_hash) is not None
        and hmac.compare_digest(stored_hash, calculate_soap_integrity_hash(record))
    )


def _stored_row_is_invalid(row: Dict[str, Any], record: SoapMedicalRecord, record_id: str) -> bool:
    return (
        str(row.get("id")) != record_id
        or row.get("user_id") != record.user_id
        or row.get("consultation_id") != record.consultation_id
        or row.get("record_number") != record.record_number
        or row.get("verification_url") != record.verification_url
        or not _hash_is_valid(row.get("integrity_hash_sha256"), record)
    )


def _listed_row_is_invalid(row: Dict[str, Any], record: SoapMedicalRecord, user_id: str) -> bool:
    return (
        str(row.get("user_id")) != user_id
        or record.user_id != user_id
        or str(row.get("id")) != record.id
        or row.get("record_number") != record.record_number
        or row.get("consultation_id") != record.consultation_id
        or row.get("verification_url") != record.verification_url
        or not _hash_is_valid(row.get("integrity_hash_sha256"), record)
    )


class SoapRecordStore:
    """Persistence of SOAP records: save/update/get/list plus payload encryption.

    `local_records` is the repository's in-memory record cache (shared by reference).
    """

    def __init__(self, supabase, encryptor: Optional[DataEncryptor], local_records: Dict[str, SoapMedicalRecord]):
        self.supabase = supabase
        self.encryptor = encryptor
        self.local_records = local_records

    def encrypt_payload(self, record: SoapMedicalRecord) -> Dict[str, Any]:
        payload = to_jsonable(record)
        if self.encryptor is not None and self.encryptor.is_configured:
            try:
                return {"_encrypted": self.encryptor.encrypt_json(payload, aad=f"soap:{record.id}")}
            except EncryptionError as exc:
                raise ThirdPartyServiceError("Gagal mengenkripsi dokumen SOAP.") from exc
        return payload

    def decrypt_payload(self, record_id: str, payload: Any) -> Dict[str, Any]:
        if not isinstance(payload, dict):
            raise ThirdPartyServiceError("Dokumen SOAP tersimpan tidak valid.")
        token = payload.get("_encrypted")
        if not token:
            return payload
        if self.encryptor is None or not self.encryptor.is_configured:
            raise ThirdPartyServiceError("Kunci dekripsi dokumen SOAP tidak tersedia.")
        try:
            return self.encryptor.decrypt_json(token, aad=f"soap:{record_id}")
        except EncryptionError as exc:
            raise ThirdPartyServiceError("Dokumen SOAP terenkripsi tidak dapat didekripsi.") from exc

    async def save(self, record: SoapMedicalRecord) -> str:
        if self.supabase is None:
            # Explicit in-memory adapter for unit tests; app dependencies always inject Supabase.
            self.local_records[record.id] = record
            return record.id
        try:
            rows = await self.supabase.post(
                "soap_records",
                {
                    "id": record.id,
                    "user_id": record.user_id,
                    "consultation_id": record.consultation_id,
                    "record_number": record.record_number,
                    "record_payload": self.encrypt_payload(record),
                    "integrity_hash_sha256": record.integrity_hash_sha256,
                    "verification_url": record.verification_url,
                },
            )
            if isinstance(rows, list) and any(str(row.get("id")) == record.id for row in rows):
                self.local_records[record.id] = record
                return record.id
            raise ThirdPartyServiceError("Pratinjau SOAP belum berhasil disimpan. Coba lagi.")
        except ThirdPartyServiceError:
            raise
        except Exception as e:
            logger.warning("Gagal menyimpan SOAP persisten (%s).", type(e).__name__)
            raise ThirdPartyServiceError("Pratinjau SOAP belum berhasil disimpan. Coba lagi.") from e

    async def update(self, record: SoapMedicalRecord) -> str:
        """Perbarui record_payload terenkripsi dan hash integritas untuk SOAP milik user."""
        if self.supabase is None:
            if record.id not in self.local_records:
                raise ThirdPartyServiceError("Dokumen SOAP tujuan tidak ditemukan.")
            existing = self.local_records[record.id]
            if existing.user_id != record.user_id:
                raise PermissionError("Tidak diizinkan memperbarui SOAP milik pengguna lain.")
            self.local_records[record.id] = record
            return record.id
        try:
            rows = await self.supabase.patch(
                "soap_records",
                {
                    "id": f"eq.{record.id}",
                    "user_id": f"eq.{record.user_id}",
                },
                {
                    "record_payload": self.encrypt_payload(record),
                    "integrity_hash_sha256": record.integrity_hash_sha256,
                },
            )
            if isinstance(rows, list) and any(str(row.get("id")) == record.id for row in rows):
                self.local_records[record.id] = record
                return record.id
            raise ThirdPartyServiceError("Dokumen SOAP tujuan tidak ditemukan atau bukan milik pengguna.")
        except (ThirdPartyServiceError, PermissionError):
            raise
        except Exception as e:
            logger.warning("Gagal memperbarui SOAP persisten (%s).", type(e).__name__)
            raise ThirdPartyServiceError("Dokumen SOAP belum berhasil diperbarui. Coba lagi.") from e

    async def get(self, record_id: str) -> Optional[SoapMedicalRecord]:
        record = self.local_records.get(record_id)
        if record is not None:
            return record
        if self.supabase is None:
            return None

        rows = await read_rows(self.supabase, "soap_records", {"id": f"eq.{record_id}", "limit": "1"})
        if rows:
            row = rows[0]
            payload = self.decrypt_payload(record_id, row.get("record_payload"))
            try:
                record = from_jsonable(payload)
            except (KeyError, TypeError, ValueError) as exc:
                raise ThirdPartyServiceError("Dokumen SOAP tersimpan tidak valid.") from exc
            if _stored_row_is_invalid(row, record, record_id):
                raise ThirdPartyServiceError("Integritas dokumen SOAP tersimpan tidak valid.")
            self.local_records[record.id] = record
            return record
        return None

    async def delete(self, record_id: str, user_id: str) -> bool:
        """Hapus rekam milik user; grup-anggota dan tautan bagi terhapus lewat ON DELETE CASCADE."""
        existing = self.local_records.get(record_id)
        if existing is not None and existing.user_id != user_id:
            return False
        self.local_records.pop(record_id, None)
        if self.supabase is None:
            return existing is not None
        try:
            rows = await self.supabase.delete("soap_records", {"id": f"eq.{record_id}", "user_id": f"eq.{user_id}"})
        except Exception as exc:
            logger.warning("Gagal menghapus SOAP persisten (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("SOAP belum berhasil dihapus. Coba lagi.") from exc
        return bool(rows)

    async def list_records(self, user_id: str, limit: int = 50) -> List[SoapMedicalRecord]:
        if not isinstance(limit, int) or not 1 <= limit <= MAX_LIST_RECORDS:
            raise ValueError("Batas riwayat SOAP tidak valid.")
        rows = await read_rows(
            self.supabase,
            "soap_records",
            {
                "user_id": f"eq.{user_id}",
                "select": "id,user_id,consultation_id,record_number,record_payload,integrity_hash_sha256,verification_url,created_at",
                "order": "created_at.desc",
                "limit": str(limit),
            },
        )
        records: List[SoapMedicalRecord] = []
        for row in rows:
            payload = self.decrypt_payload(str(row.get("id", "")), row.get("record_payload"))
            try:
                if not isinstance(payload, dict):
                    raise ValueError
                record = from_jsonable(payload)
                if _listed_row_is_invalid(row, record, user_id):
                    raise ValueError
            except (KeyError, TypeError, ValueError):
                raise ThirdPartyServiceError("Riwayat SOAP tersimpan tidak valid atau gagal verifikasi integritas.") from None
            self.local_records[record.id] = record
            records.append(record)
        return records
