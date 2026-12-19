"""Konteks chat dari beberapa grup SOAP, rekam diurutkan dari yang paling lama.

Urutan kronologis membuat AI bisa membaca perkembangan (mis. hari 1 luka parah,
hari 3 sudah membaik) alih-alih hanya catatan terakhir.
"""

from datetime import datetime
from typing import Optional

from app.application.dtos.chat_dtos import ScreeningContextDTO
from app.application.use_cases.manage_soap_groups import (
    DEFAULT_GROUP_NAME,
    LIST_RECORD_LIMIT,
    GROUP_NAME_AAD,
    RECORD_TITLE_AAD,
)
from app.application.use_cases.soap_chat_context.budget import SOAP_CONTEXT_LIMIT, clip
from app.application.use_cases.soap_chat_context.facts import soap_answered_facts
from app.application.use_cases.soap_chat_context.sections import soap_context_text
from app.application.use_cases.soap_chat_context.today_record import LOCAL_TZ
from app.domain.entities.soap_record import SoapMedicalRecord
from app.domain.repositories.base_soap_group_repository import BaseSoapGroupRepository
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.domain.services.text_cipher import BaseTextCipher, TextCipherError

MAX_GROUPS_IN_CHAT = 10
MAX_RECORDS_IN_CHAT = 20
MIN_PER_RECORD_CHARS = 1_500
LOOSE_RECORDS_LABEL = "Catatan pilihan"
_CONTEXT_TYPE = "soap"


class ResolveSoapGroupChatContextUseCase:
    def __init__(
        self,
        groups: BaseSoapGroupRepository,
        records: BaseSoapRepository,
        cipher: BaseTextCipher,
    ) -> None:
        self._groups = groups
        self._records = records
        self._cipher = cipher

    def _open(self, token: Optional[str], aad: str, fallback: str) -> str:
        if not token:
            return fallback
        try:
            return self._cipher.open(token, aad)
        except TextCipherError:
            return fallback

    async def execute(
        self,
        user_id: str,
        group_ids: list[str],
        record_ids: Optional[list[str]] = None,
    ) -> Optional[ScreeningContextDTO]:
        ids = list(dict.fromkeys(group_ids))[:MAX_GROUPS_IN_CHAT]
        picked = list(dict.fromkeys(record_ids or []))[:MAX_RECORDS_IN_CHAT]
        if not ids and not picked:
            return None

        records = {str(r.id): r for r in await self._records.list_soap_records(user_id, limit=LIST_RECORD_LIMIT)}
        for record_id in picked:
            if record_id not in records:
                raise PermissionError("Catatan SOAP untuk konteks chat bukan milik Anda.")
        memberships = await self._groups.list_memberships(user_id)

        selected: list[tuple[str, list[tuple[SoapMedicalRecord, str]]]] = []
        included: set[str] = set()
        for group_id in ids:
            row = await self._groups.get_group(group_id, user_id)
            if row is None:
                raise PermissionError("Grup SOAP untuk konteks chat bukan milik Anda.")
            name = self._open(row.get("name_ciphertext"), GROUP_NAME_AAD, DEFAULT_GROUP_NAME)
            members = []
            for membership in memberships:
                record = records.get(str(membership["record_id"]))
                if record is None or str(membership["group_id"]) != group_id:
                    continue
                title = self._open(
                    membership.get("title_ciphertext"),
                    RECORD_TITLE_AAD,
                    record.subjective.chief_complaint or DEFAULT_GROUP_NAME,
                )
                members.append((record, title))
                included.add(str(record.id))
            members.sort(key=lambda item: item[0].created_at)
            selected.append((name, members))

        loose = [
            (records[rid], records[rid].subjective.chief_complaint or DEFAULT_GROUP_NAME)
            for rid in picked
            if rid not in included
        ]
        if loose:
            loose.sort(key=lambda item: item[0].created_at)
            selected.append((LOOSE_RECORDS_LABEL, loose))

        all_records = [record for _, members in selected for record, _ in members]
        if not all_records:
            return None
        return _build_context(selected, all_records)


def _build_context(
    selected: list[tuple[str, list[tuple[SoapMedicalRecord, str]]]],
    all_records: list[SoapMedicalRecord],
) -> ScreeningContextDTO:
    per_record = max(MIN_PER_RECORD_CHARS, SOAP_CONTEXT_LIMIT // len(all_records))
    blocks: list[str] = []
    for name, members in selected:
        lines = [f"Grup: {name}"]
        for record, title in members:
            lines.append(
                f"[{_local_date(record.created_at)}] {record.record_number} — {title}\n"
                f"{clip(soap_context_text(record), per_record)}"
            )
        blocks.append("\n".join(lines))

    latest = max(all_records, key=lambda record: record.created_at)
    names = ", ".join(name for name, _ in selected)
    return ScreeningContextDTO(
        module_id="soap_groups",
        module_title=f"Grup SOAP: {names}"[:200],
        risk_level=latest.assessment.triage_urgency or "unknown",
        summary_highlight=clip("\n\n".join(blocks), SOAP_CONTEXT_LIMIT),
        known_pain_scale=latest.subjective.pain_scale,
        red_flags=(
            ["Keadaan darurat tercatat pada salah satu rekam"]
            if any(record.assessment.is_emergency for record in all_records)
            else []
        ),
        answered_facts=soap_answered_facts(latest),
        context_type=_CONTEXT_TYPE,
    )


def _local_date(iso_timestamp: str) -> str:
    try:
        return datetime.fromisoformat(iso_timestamp).astimezone(LOCAL_TZ).strftime("%d/%m/%Y")
    except (TypeError, ValueError):
        return iso_timestamp[:10]
