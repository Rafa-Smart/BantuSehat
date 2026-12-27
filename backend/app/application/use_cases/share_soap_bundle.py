"""Tautan berbagi untuk beberapa rekam SOAP sekaligus.

Pasien memilih catatan dari riwayat (per grup atau per catatan), lalu satu tautan dibuat.
Penerima dan dokter tetap melalui aturan yang sama dengan tautan satu rekam.
"""

import hashlib
import secrets
from typing import Any, Optional

from app.application.use_cases.share_soap_record import ShareSoapRecordUseCase, normalize_share_options
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.domain.repositories.base_soap_share_bundle_repository import BaseSoapShareBundleRepository

MAX_RECORDS_PER_BUNDLE = 50
MAX_TOKEN_LENGTH = 128


class ShareSoapBundleUseCase:
    def __init__(
        self,
        records: BaseSoapRepository,
        bundles: BaseSoapShareBundleRepository,
        single: ShareSoapRecordUseCase,
    ):
        self.records = records
        self.bundles = bundles
        self.single = single

    async def create(
        self,
        record_ids: list[str],
        patient_id: str,
        share_options: Optional[dict[str, bool]] = None,
    ) -> tuple[str, dict[str, Any]]:
        unique_ids = list(dict.fromkeys(record_ids))
        if not 1 <= len(unique_ids) <= MAX_RECORDS_PER_BUNDLE:
            raise ValueError(f"Pilih 1 sampai {MAX_RECORDS_PER_BUNDLE} catatan.")
        for record_id in unique_ids:
            record = await self.records.get_soap_record(record_id)
            if record is None or record.user_id != patient_id:
                raise LookupError("SOAP tidak ditemukan.")
        token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        bundle = await self.bundles.create(
            patient_id, token_hash, unique_ids, normalize_share_options(share_options)
        )
        return token, bundle

    async def revoke(self, bundle_id: str, patient_id: str) -> None:
        if not await self.bundles.revoke(bundle_id, patient_id):
            raise LookupError("Tautan SOAP tidak ditemukan.")

    async def _resolve(self, token: str) -> tuple[dict[str, Any], list[Any]]:
        if not token or len(token) > MAX_TOKEN_LENGTH:
            raise LookupError("Tautan SOAP tidak valid.")
        bundle = await self.bundles.by_token(hashlib.sha256(token.encode()).hexdigest())
        if not bundle:
            raise LookupError("Tautan SOAP tidak tersedia.")
        records = []
        for record_id in bundle["record_ids"]:
            record = await self.records.get_soap_record(record_id)
            if record is not None and record.user_id == bundle["patient_id"]:
                records.append(record)
        if not records:
            raise LookupError("SOAP tidak tersedia.")
        return bundle, records

    async def view(self, token: str) -> dict[str, Any]:
        bundle, records = await self._resolve(token)
        options = normalize_share_options(bundle.get("share_options"))
        profile = await self.single.latest_profile(bundle["patient_id"], options)
        return {"records": records, "share_options": options, "latest_medical_profile": profile,
                "shared_at": bundle.get("created_at")}

    async def save_all(self, token: str, doctor_id: str) -> list[Any]:
        await self.single.ensure_doctor(doctor_id)
        view = await self.view(token)
        return [
            await self.single.copy_to_doctor(
                doctor_id, record, view["latest_medical_profile"], view["share_options"]
            )
            for record in view["records"]
        ]
