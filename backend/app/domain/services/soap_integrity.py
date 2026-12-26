"""Shared domain service for SOAP record JSON serialization and SHA-256 integrity hashing."""

from dataclasses import asdict, is_dataclass
import hashlib
import json
from typing import Any, Dict

from app.domain.entities.soap_record import SoapMedicalRecord


def to_jsonable(value: Any) -> Any:
    """Recursively convert dataclasses, dicts, and lists/tuples into JSON-serializable primitives."""
    if is_dataclass(value) and not isinstance(value, type):
        return {key: to_jsonable(item) for key, item in asdict(value).items()}
    if isinstance(value, dict):
        return {key: to_jsonable(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [to_jsonable(item) for item in value]
    return value


def _entry_payload(entry: Any) -> Dict[str, Any]:
    """Entri tanpa rangkuman/dasar penyusunan di-hash persis seperti sebelumnya (kompatibel mundur)."""
    payload = to_jsonable(entry)
    for key in ("plain_summary", "basis"):
        if not payload.get(key):
            payload.pop(key, None)
    return payload


NEW_SUBJECTIVE_KEYS = ("source_kind", "qa", "complaint_pending")
NEW_OBJECTIVE_KEYS = ("structured", "omitted_reason", "notes")


def section_payload(section: Any, new_keys: tuple) -> Dict[str, Any]:
    """Kunci baru yang kosong tidak ikut di-hash agar hash catatan lama tetap valid."""
    payload = to_jsonable(section)
    for key in new_keys:
        if not payload.get(key):
            payload.pop(key, None)
    return payload


def has_extended_soap_fields(record: SoapMedicalRecord) -> bool:
    """Return True when a SOAP record uses v2+ narrative/entry/medication fields."""
    return bool(
        record.entries
        or record.unified_summary
        or record.version > 1
        or record.regular_medications
        or record.ai_status != "template"
        or record.edited_sections
    )


def calculate_soap_integrity_hash(record: SoapMedicalRecord) -> str:
    """Compute canonical SHA-256 integrity hash for a SOAP medical record.

    Preserves exact legacy hash structure when extended v2 fields are absent/default
    so all previously encrypted SOAP records remain verifiable without migration.
    """
    integrity_payload: Dict[str, Any] = {
        "user_id": record.user_id,
        "record_number": record.record_number,
        "patient_name": record.patient_name,
        "patient_nik_masked": record.patient_nik_masked,
        "patient_age": record.patient_age,
        "patient_gender": record.patient_gender,
        "created_at": record.created_at,
        "subjective": section_payload(record.subjective, NEW_SUBJECTIVE_KEYS),
        "objective": section_payload(record.objective, NEW_OBJECTIVE_KEYS),
        "assessment": to_jsonable(record.assessment),
        "plan": to_jsonable(record.plan),
    }
    if has_extended_soap_fields(record):
        integrity_payload["entries"] = [_entry_payload(entry) for entry in record.entries]
        integrity_payload["unified_summary"] = record.unified_summary
        integrity_payload["version"] = record.version
        integrity_payload["regular_medications"] = to_jsonable(record.regular_medications)
        integrity_payload["ai_status"] = record.ai_status
        if record.edited_sections:
            integrity_payload["edited_sections"] = list(record.edited_sections)

    serialized = json.dumps(
        integrity_payload,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()
