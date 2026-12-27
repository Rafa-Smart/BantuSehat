from datetime import datetime, timezone
from typing import Any, Optional

from app.core.errors import ThirdPartyServiceError
from app.domain.repositories.base_soap_group_repository import BaseSoapGroupRepository
from app.infrastructure.database.soap_rows import read_rows

_GROUPS = "soap_groups"
_MEMBERS = "soap_group_members"


class SupabaseSoapGroupRepository(BaseSoapGroupRepository):
    def __init__(self, client):
        self.client = client

    def _ready(self) -> None:
        if not self.client.is_configured:
            raise ThirdPartyServiceError("Penyimpanan grup SOAP belum dikonfigurasi.")

    async def _write(self, operation: str, *args) -> list[dict[str, Any]]:
        try:
            return await getattr(self.client, operation)(*args)
        except Exception as exc:
            raise ThirdPartyServiceError("Penyimpanan grup SOAP sementara tidak tersedia.") from exc

    async def create_group(self, patient_id: str, name_ciphertext: str) -> dict[str, Any]:
        self._ready()
        rows = await self._write(
            "post", _GROUPS, {"patient_id": patient_id, "name_ciphertext": name_ciphertext}
        )
        if not rows:
            raise ThirdPartyServiceError("Grup SOAP gagal dibuat.")
        return rows[0]

    async def list_groups(self, patient_id: str) -> list[dict[str, Any]]:
        self._ready()
        return await read_rows(
            self.client,
            _GROUPS,
            {"patient_id": f"eq.{patient_id}", "order": "created_at.asc"},
        )

    async def get_group(self, group_id: str, patient_id: str) -> Optional[dict[str, Any]]:
        self._ready()
        rows = await read_rows(
            self.client,
            _GROUPS,
            {"id": f"eq.{group_id}", "patient_id": f"eq.{patient_id}", "limit": "1"},
        )
        return rows[0] if rows else None

    async def rename_group(self, group_id: str, patient_id: str, name_ciphertext: str) -> bool:
        self._ready()
        rows = await self._write(
            "patch",
            _GROUPS,
            {"id": f"eq.{group_id}", "patient_id": f"eq.{patient_id}"},
            {
                "name_ciphertext": name_ciphertext,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            },
        )
        return bool(rows)

    async def delete_group(self, group_id: str, patient_id: str) -> bool:
        self._ready()
        rows = await self._write(
            "delete", _GROUPS, {"id": f"eq.{group_id}", "patient_id": f"eq.{patient_id}"}
        )
        return bool(rows)

    async def list_memberships(self, patient_id: str) -> list[dict[str, Any]]:
        self._ready()
        return await read_rows(self.client, _MEMBERS, {"patient_id": f"eq.{patient_id}"})

    async def set_membership(
        self,
        record_id: str,
        group_id: str,
        patient_id: str,
        title_ciphertext: Optional[str],
    ) -> dict[str, Any]:
        self._ready()
        rows = await self._write(
            "upsert",
            _MEMBERS,
            {
                "record_id": record_id,
                "group_id": group_id,
                "patient_id": patient_id,
                "title_ciphertext": title_ciphertext,
            },
        )
        if not rows:
            raise ThirdPartyServiceError("Keanggotaan grup SOAP gagal disimpan.")
        return rows[0]

    async def set_membership_title(
        self, record_id: str, patient_id: str, title_ciphertext: str
    ) -> bool:
        self._ready()
        rows = await self._write(
            "patch",
            _MEMBERS,
            {"record_id": f"eq.{record_id}", "patient_id": f"eq.{patient_id}"},
            {"title_ciphertext": title_ciphertext},
        )
        return bool(rows)
