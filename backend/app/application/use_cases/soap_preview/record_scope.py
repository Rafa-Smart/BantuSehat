"""Fetch and validate the scan records (lab, skin, wound) that a SOAP preview may use."""

from typing import Any, Awaitable, Callable, Dict, List, Optional

from app.application.dtos.soap_dtos import GenerateSoapInput

from app.core.errors import ThirdPartyServiceError


def validate_scan_record_scope(records: Any, user_id: str, consultation_id: Optional[str]) -> None:
    if not isinstance(records, list) or any(not isinstance(record, dict) for record in records):
        raise ThirdPartyServiceError("Respons rekam scan untuk SOAP tidak valid.")
    for record in records:
        if record.get("user_id") != user_id:
            raise ThirdPartyServiceError("Pemilik rekam scan untuk SOAP tidak valid.")
        if consultation_id is not None and record.get("consultation_id") != consultation_id:
            raise ThirdPartyServiceError("Rekam scan tidak cocok dengan konsultasi SOAP.")


def validate_selected_record_ids(records: List[Dict[str, Any]], selected_ids: List[str]) -> None:
    if not selected_ids:
        return
    returned_ids = {record.get("id") for record in records}
    if returned_ids != set(selected_ids):
        raise ValueError(
            "Sebagian hasil scan yang dipilih tidak ditemukan atau bukan milik pasien. "
            "Pilih ulang hasil scan sebelum membuat SOAP."
        )


async def fetch_scoped_records(
    fetch: Callable[..., Awaitable[Any]], inp: GenerateSoapInput, selected_ids: List[str]
) -> Any:
    """Fetch explicitly selected records, or the consultation-scoped default set, then validate them."""
    records = (
        await fetch(inp.user_id, inp.consultation_id, selected_ids)
        if selected_ids
        else await fetch(inp.user_id, inp.consultation_id)
    )
    validate_scan_record_scope(records, inp.user_id, None if selected_ids else inp.consultation_id)
    validate_selected_record_ids(records, selected_ids)
    return records
