from datetime import datetime, timezone
from typing import Any

from app.core.errors import ThirdPartyServiceError
from app.domain.services.share_expiry import is_share_expired
from app.domain.repositories.base_soap_share_bundle_repository import BaseSoapShareBundleRepository

DEFAULT_SHARE_OPTIONS = {
    "include_address": False,
    "include_phone": False,
    "include_emergency_contact": False,
    "include_nik": False,
}


class SupabaseSoapShareBundleRepository(BaseSoapShareBundleRepository):
    def __init__(self, client):
        self.client = client

    def _ready(self):
        if not self.client.is_configured:
            raise ThirdPartyServiceError("Penyimpanan berbagi SOAP belum dikonfigurasi.")

    async def _query(self, operation: str, *args):
        try:
            return await getattr(self.client, operation)(*args)
        except Exception as exc:
            raise ThirdPartyServiceError("Penyimpanan berbagi SOAP sementara tidak tersedia.") from exc

    async def create(
        self,
        patient_id: str,
        token_hash: str,
        record_ids: list[str],
        share_options: dict[str, bool],
    ) -> dict[str, Any]:
        self._ready()
        options = {**DEFAULT_SHARE_OPTIONS, **{k: bool(v) for k, v in share_options.items() if k in DEFAULT_SHARE_OPTIONS}}
        rows = await self._query(
            "post",
            "soap_share_bundles",
            {
                "patient_id": patient_id,
                "token_hash": token_hash,
                "record_ids": record_ids,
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
            "soap_share_bundles",
            {"token_hash": f"eq.{token_hash}", "revoked_at": "is.null", "limit": "1"},
        )
        if not rows or is_share_expired(rows[0]):
            return None
        return rows[0]

    async def revoke(self, bundle_id: str, patient_id: str) -> bool:
        self._ready()
        rows = await self._query(
            "patch",
            "soap_share_bundles",
            {"id": f"eq.{bundle_id}", "patient_id": f"eq.{patient_id}", "revoked_at": "is.null"},
            {"revoked_at": datetime.now(timezone.utc).isoformat()},
        )
        return bool(rows)
