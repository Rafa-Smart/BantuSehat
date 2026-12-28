"""Application use case for collecting and validating real, user-owned SOAP clinical evidence."""

import asyncio
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from app.application.use_cases.screening.soap_screening_explanation import screening_soap_extras
from app.domain.entities.soap_evidence import EvidenceBundle, EvidenceItem
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.domain.services.soap_scan_plain import skin_plain_for_row, wound_plain_for_row
from app.domain.services.soap_interpretation.titles import INSTRUMENT_TITLES as _INSTRUMENT_TITLES
from app.domain.services.soap_evidence_validator import (
    build_deidentified_profile,
    validate_evidence_item,
)

def _lab_ref_range(row: Dict[str, Any]) -> str:
    """Rentang rujukan dari kolom ``ref_min``/``ref_max`` (atau ``ref_range`` bila sudah berupa teks)."""
    if row.get("ref_range"):
        return str(row["ref_range"])
    low, high = row.get("ref_min"), row.get("ref_max")
    if low is not None and high is not None:
        return f"{low:g}-{high:g}" if isinstance(low, (int, float)) and isinstance(high, (int, float)) else f"{low}-{high}"
    return ""


def _stored_plain(row: Dict[str, Any]) -> Dict[str, Any]:
    """Penjelasan awam yang disimpan saat pindai (sama persis dengan halaman pindai); kosong untuk data lama."""
    summary = row.get("patient_summary")
    if isinstance(summary, dict) and summary.get("summary"):
        return {"plain": summary}
    return {}


@dataclass(frozen=True)
class SoapSourcesInput:
    """Explicitly selected clinical source IDs for building or appending a SOAP entry."""

    user_id: str
    consultation_id: Optional[str] = None
    screening_record_id: Optional[str] = None
    measurement_record_ids: List[str] = field(default_factory=list)
    lab_record_ids: List[str] = field(default_factory=list)
    skin_record_ids: List[str] = field(default_factory=list)
    wound_record_ids: List[str] = field(default_factory=list)
    manual_note: Optional[str] = None


class CollectSoapEvidenceUseCase:
    """Gather and validate multimodal clinical evidence strictly from explicit user-owned records."""

    @staticmethod
    async def _one(selected: Any, load: Any) -> List[EvidenceItem]:
        if not selected:
            return []
        item = await load()
        return [item] if item is not None else []

    @staticmethod
    async def _many(selected: Any, load: Any) -> List[EvidenceItem]:
        return list(await load()) if selected else []

    def __init__(self, soap_repo: BaseSoapRepository) -> None:
        self.soap_repo = soap_repo

    async def execute(self, inp: SoapSourcesInput) -> Tuple[EvidenceBundle, Dict[str, Any]]:
        """Collect evidence items and return (deidentified_bundle, raw_profile)."""
        # Semua sumber dibaca bersamaan (urutan hasil tetap), tanpa mengurangi isi data.
        uid = inp.user_id
        raw_profile, *parts = await asyncio.gather(
            self.soap_repo.get_patient_profile(uid),
            self._one(inp.consultation_id, lambda: self._collect_consultation(uid, inp.consultation_id)),
            self._one(inp.screening_record_id, lambda: self._collect_screening(uid, inp.screening_record_id)),
            self._many(inp.measurement_record_ids, lambda: self._collect_measurements(uid, inp.measurement_record_ids)),
            self._many(inp.lab_record_ids, lambda: self._collect_labs(uid, inp.lab_record_ids)),
            self._many(inp.skin_record_ids, lambda: self._collect_skins(uid, inp.skin_record_ids)),
            self._many(inp.wound_record_ids, lambda: self._collect_wounds(uid, inp.wound_record_ids)),
        )
        deidentified_profile, completeness = build_deidentified_profile(raw_profile)

        items: List[EvidenceItem] = [item for part in parts for item in part]

        if inp.manual_note and inp.manual_note.strip():
            items.append(self._collect_manual_note(inp.user_id, inp.manual_note.strip()))

        for item in items:
            for reason in item.missing:
                completeness.append(f"{item.title}: {reason}")

        return EvidenceBundle(profile=deidentified_profile, items=items, completeness=completeness), raw_profile

    async def _collect_consultation(self, user_id: str, consultation_id: str) -> Optional[EvidenceItem]:
        cons = await self.soap_repo.get_consultation_full_data(user_id, consultation_id)
        if not cons:
            raise ValueError("Sesi konsultasi tidak ditemukan atau bukan milik pengguna.")
        messages = cons.get("messages")
        if not messages and cons.get("patient_messages"):
            messages = [{"sender": "pasien", "content": m} for m in cons["patient_messages"]]
        facts = {
            "chief_complaint": cons.get("chief_complaint", ""),
            "urgency": cons.get("urgency", "unknown"),
            "is_emergency": bool(cons.get("is_emergency", False)),
            "duration_days": cons.get("duration_days"),
            "pain_scale": cons.get("pain_scale"),
            "cited_sources": cons.get("cited_sources") or [],
            "messages": messages or [],
            "truncated": bool(cons.get("truncated", False)),
        }
        return validate_evidence_item(
            source_type="consultation",
            source_id=consultation_id,
            owner_user_id=cons.get("user_id"),
            current_user_id=user_id,
            captured_at=cons.get("created_at") or datetime.now(timezone.utc).isoformat(),
            title=f"Konsultasi AI: {cons.get('chief_complaint', 'Keluhan Pasien')}",
            facts=facts,
        )

    async def _collect_screening(self, user_id: str, record_id: str) -> Optional[EvidenceItem]:
        rec = await self.soap_repo.get_screening_record_by_id(user_id, record_id)
        if not rec:
            raise ValueError("Hasil skrining klinis tidak ditemukan atau bukan milik pengguna.")
        facts = {
            "module_title": rec.get("module_title", ""),
            "title": rec.get("title", ""),
            "risk_level": rec.get("risk_level", "unknown"),
            "score": rec.get("score"),
            "summary": rec.get("summary", ""),
            "answers": rec.get("answers") or {},
            "triggered_rules": rec.get("triggered_rules") or [],
            "red_flags": rec.get("red_flags") or [],
        }
        facts.update(await screening_soap_extras(facts["module_title"] or facts["title"], facts["answers"]))
        return validate_evidence_item(
            source_type="screening",
            source_id=str(rec.get("id") or record_id),
            owner_user_id=rec.get("user_id"),
            current_user_id=user_id,
            captured_at=rec.get("created_at"),
            title=f"Skrining Klinis: {rec.get('module_title') or rec.get('title') or 'Wawancara AI'}",
            facts=facts,
        )

    async def _collect_measurements(self, user_id: str, record_ids: List[str]) -> List[EvidenceItem]:
        rows = await self.soap_repo.get_measurements_by_ids(user_id, record_ids)
        items: List[EvidenceItem] = []
        for row in rows:
            instrument_id = str(row.get("instrument_id") or "")
            metrics = row.get("result") if isinstance(row.get("result"), dict) else {}
            title = _INSTRUMENT_TITLES.get(instrument_id, f"Deteksi Dini ({instrument_id or 'Alat'})")
            facts = {
                "instrument": instrument_id,
                "quality_status": row.get("quality_status", "unknown"),
                "metrics": metrics,
            }
            items.append(
                validate_evidence_item(
                    source_type="measurement",
                    source_id=str(row.get("id") or ""),
                    owner_user_id=row.get("user_id"),
                    current_user_id=user_id,
                    captured_at=row.get("measured_at"),
                    title=title,
                    facts=facts,
                    explicitly_selected=True,
                )
            )
        return items

    async def _collect_labs(self, user_id: str, record_ids: List[str]) -> List[EvidenceItem]:
        rows = await self.soap_repo.get_patient_lab_records(user_id, record_ids=record_ids)
        items: List[EvidenceItem] = []
        for row in rows:
            facts = {
                "test_name": row.get("test_name", ""),
                "loinc_code": row.get("loinc_code", ""),
                "value": row.get("extracted_value", row.get("value")),
                "unit": row.get("unit", ""),
                "status": row.get("status", "unknown"),
                "ref_range": _lab_ref_range(row),
                "ref_min": row.get("ref_min"),
                "ref_max": row.get("ref_max"),
                "image_path": row.get("source_image_path"),
                **_stored_plain(row),
            }
            items.append(
                validate_evidence_item(
                    source_type="lab",
                    source_id=str(row.get("id") or ""),
                    owner_user_id=row.get("user_id"),
                    current_user_id=user_id,
                    captured_at=row.get("created_at"),
                    title=f"Hasil Lab: {row.get('test_name') or 'Parameter Lab'}",
                    facts=facts,
                )
            )
        return items

    async def _collect_skins(self, user_id: str, record_ids: List[str]) -> List[EvidenceItem]:
        rows = await self.soap_repo.get_patient_skin_records(user_id, record_ids=record_ids)
        items: List[EvidenceItem] = []
        for row in rows:
            facts = {
                "predicted_class": row.get("predicted_class", ""),
                "risk_level": row.get("risk_level", "unknown"),
                "confidence": row.get("confidence"),
                "abcde_score": row.get("abcde_score", ""),
                "image_path": row.get("image_path"),
                "plain": _stored_plain(row).get("plain") or skin_plain_for_row(row),
            }
            items.append(
                validate_evidence_item(
                    source_type="skin",
                    source_id=str(row.get("id") or ""),
                    owner_user_id=row.get("user_id"),
                    current_user_id=user_id,
                    captured_at=row.get("created_at"),
                    title=f"DermaScan: {row.get('predicted_class') or 'Lesi Kulit'}",
                    facts=facts,
                )
            )
        return items

    async def _collect_wounds(self, user_id: str, record_ids: List[str]) -> List[EvidenceItem]:
        rows = await self.soap_repo.get_patient_wound_records(user_id, record_ids=record_ids)
        items: List[EvidenceItem] = []
        for row in rows:
            facts = {
                "wound_type": row.get("wound_type", ""),
                "healing_phase": row.get("healing_phase", ""),
                "estimated_days": row.get("estimated_days", ""),
                "infection_signs": row.get("infection_signs"),
                "tetanus_risk": row.get("tetanus_risk"),
                "emergency_level": row.get("emergency_level"),
                "clinical_summary": row.get("clinical_summary", ""),
                "image_path": row.get("image_path"),
                "plain": _stored_plain(row).get("plain") or wound_plain_for_row(row),
            }
            items.append(
                validate_evidence_item(
                    source_type="wound",
                    source_id=str(row.get("id") or ""),
                    owner_user_id=row.get("user_id"),
                    current_user_id=user_id,
                    captured_at=row.get("created_at"),
                    title=f"WoundScan: {row.get('wound_type') or 'Pemeriksaan Luka'}",
                    facts=facts,
                )
            )
        return items

    @staticmethod
    def _collect_manual_note(user_id: str, note: str) -> EvidenceItem:
        now_iso = datetime.now(timezone.utc).isoformat()
        return validate_evidence_item(
            source_type="manual_note",
            source_id=f"note-{now_iso}",
            owner_user_id=user_id,
            current_user_id=user_id,
            captured_at=now_iso,
            title="Catatan Tambahan Pasien",
            facts={"note": note},
        )
