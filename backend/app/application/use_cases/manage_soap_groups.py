"""Grup SOAP: daftar, buat, ganti nama, dan pindahkan rekam antar grup.

Setiap rekam SOAP berada tepat di satu grup. Rekam lama yang belum punya grup
dikelompokkan otomatis saat daftar grup dibaca (satu grup per rekam, sesuai aturan
"tambah ke baru = grup baru"). Nama grup dan judul rekam dienkripsi.
"""

from typing import Optional

from app.application.dtos.soap_group_dtos import SoapGroupListView, SoapGroupRecordView, SoapGroupView
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.soap_record import SoapMedicalRecord
from app.domain.repositories.base_soap_group_repository import BaseSoapGroupRepository
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.domain.services.text_cipher import BaseTextCipher, TextCipherError

MAX_GROUP_NAME_LENGTH = 80
MAX_RECORD_TITLE_LENGTH = 120
DEFAULT_GROUP_NAME = "Catatan SOAP"
LIST_RECORD_LIMIT = 500

GROUP_NAME_AAD = "soap_group_name"
RECORD_TITLE_AAD = "soap_group_record_title"


def clean_name(value: Optional[str], limit: int, field_label: str) -> str:
    name = " ".join((value or "").split())
    if not name:
        raise ValueError(f"{field_label} tidak boleh kosong.")
    if len(name) > limit:
        raise ValueError(f"{field_label} maksimal {limit} karakter.")
    return name


class ManageSoapGroupsUseCase:
    def __init__(
        self,
        groups: BaseSoapGroupRepository,
        records: BaseSoapRepository,
        cipher: BaseTextCipher,
    ) -> None:
        self._groups = groups
        self._records = records
        self._cipher = cipher

    # --- enkripsi -------------------------------------------------------------

    def _seal(self, plaintext: str, aad: str) -> str:
        if not self._cipher.is_configured:
            raise ThirdPartyServiceError("Penyimpanan grup SOAP belum dikonfigurasi.")
        try:
            return self._cipher.seal(plaintext, aad)
        except TextCipherError as exc:
            raise ThirdPartyServiceError("Nama grup SOAP gagal dienkripsi.") from exc

    def _open(self, token: Optional[str], aad: str, fallback: str) -> str:
        if not token:
            return fallback
        try:
            return self._cipher.open(token, aad)
        except TextCipherError:
            return fallback

    # --- baca -----------------------------------------------------------------

    async def list_groups(self, patient_id: str) -> SoapGroupListView:
        records = await self._records.list_soap_records(patient_id, limit=LIST_RECORD_LIMIT)
        by_id = {record.id: record for record in records}
        memberships = {m["record_id"]: m for m in await self._groups.list_memberships(patient_id)}
        # Rekam tanpa grup tetap tanpa grup: pengguna memilih grup saat membuat catatan.

        group_rows = await self._groups.list_groups(patient_id)
        groups: list[SoapGroupView] = []
        for row in group_rows:
            members = [
                self._record_view(by_id[m["record_id"]], m)
                for m in memberships.values()
                if str(m["group_id"]) == str(row["id"]) and m["record_id"] in by_id
            ]
            members.sort(key=lambda item: item.created_at)
            groups.append(
                SoapGroupView(
                    id=str(row["id"]),
                    name=self._open(row.get("name_ciphertext"), GROUP_NAME_AAD, DEFAULT_GROUP_NAME),
                    created_at=str(row.get("created_at") or ""),
                    records=members,
                )
            )
        ungrouped = [self._record_view(r, None) for r in records if str(r.id) not in memberships]
        return SoapGroupListView(groups=groups, ungrouped=ungrouped)

    def _record_view(self, record: SoapMedicalRecord, membership: Optional[dict]) -> SoapGroupRecordView:
        title_token = membership.get("title_ciphertext") if membership else None
        fallback = record.subjective.chief_complaint or DEFAULT_GROUP_NAME
        return SoapGroupRecordView(
            record_id=str(record.id),
            record_number=record.record_number,
            created_at=record.created_at,
            title=self._open(title_token, RECORD_TITLE_AAD, fallback),
        )

    # --- tulis ----------------------------------------------------------------

    async def create_group(self, patient_id: str, name: str) -> dict:
        clean = clean_name(name, MAX_GROUP_NAME_LENGTH, "Nama grup")
        row = await self._groups.create_group(patient_id, self._seal(clean, GROUP_NAME_AAD))
        return {"id": str(row["id"]), "name": clean}

    async def rename_group(self, patient_id: str, group_id: str, name: str) -> None:
        clean = clean_name(name, MAX_GROUP_NAME_LENGTH, "Nama grup")
        if not await self._groups.rename_group(group_id, patient_id, self._seal(clean, GROUP_NAME_AAD)):
            raise LookupError("Grup SOAP tidak ditemukan.")

    async def rename_record(self, patient_id: str, record_id: str, title: str) -> None:
        clean = clean_name(title, MAX_RECORD_TITLE_LENGTH, "Nama SOAP")
        await self._owned_record(patient_id, record_id)
        if not await self._groups.set_membership_title(
            record_id, patient_id, self._seal(clean, RECORD_TITLE_AAD)
        ):
            raise LookupError("Rekam SOAP belum berada di grup. Pindahkan dulu ke grup.")

    async def delete_group(self, patient_id: str, group_id: str) -> None:
        """Hapus grup saja; rekam SOAP di dalamnya tetap ada dan kembali tanpa grup."""
        if not await self._groups.delete_group(group_id, patient_id):
            raise LookupError("Grup SOAP tidak ditemukan.")

    async def delete_record(self, patient_id: str, record_id: str) -> None:
        """Hapus permanen satu rekam SOAP beserta keanggotaan grup dan tautan bagi."""
        await self._owned_record(patient_id, record_id)
        if not await self._records.delete_soap_record(record_id, patient_id):
            raise LookupError("SOAP tidak ditemukan.")

    async def assign_record(
        self,
        patient_id: str,
        record_id: str,
        group_id: Optional[str] = None,
        new_group_name: Optional[str] = None,
    ) -> str:
        """Pindahkan rekam ke grup yang ada, atau buat grup baru. Mengembalikan id grup."""
        record = await self._owned_record(patient_id, record_id)
        return await self._assign(patient_id, record, group_id, new_group_name)

    async def _assign(
        self,
        patient_id: str,
        record: SoapMedicalRecord,
        group_id: Optional[str],
        new_group_name: Optional[str],
    ) -> str:
        if group_id:
            if await self._groups.get_group(group_id, patient_id) is None:
                raise LookupError("Grup SOAP tidak ditemukan.")
            target = group_id
        else:
            name = clean_name(
                new_group_name or record.subjective.chief_complaint or DEFAULT_GROUP_NAME,
                MAX_GROUP_NAME_LENGTH,
                "Nama grup",
            )
            row = await self._groups.create_group(patient_id, self._seal(name, GROUP_NAME_AAD))
            target = str(row["id"])
        await self._groups.set_membership(str(record.id), target, patient_id, None)
        return target

    async def _owned_record(self, patient_id: str, record_id: str) -> SoapMedicalRecord:
        record = await self._records.get_soap_record(record_id)
        if record is None or record.user_id != patient_id:
            raise LookupError("SOAP tidak ditemukan.")
        return record
