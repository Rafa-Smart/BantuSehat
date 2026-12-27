"""Edit isi catatan SOAP oleh pemiliknya dan susun ulang kesimpulan (A) dari isi terbaru."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List, Optional

from app.application.use_cases.generate_soap_narrative import GenerateSoapNarrativeUseCase
from app.domain.services.soap_answer_sheet import answer_sheet_lines, sanitize_answer_sheet
from app.domain.entities.soap_record import (
    AssessmentData,
    ObjectiveData,
    PlanData,
    SoapMedicalRecord,
    SubjectiveData,
)
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.domain.services.soap_integrity import calculate_soap_integrity_hash
from app.domain.services.soap_reassessment import build_reassessment

MAX_TEXT = 4000
MAX_ITEMS = 60


@dataclass(frozen=True)
class SoapSectionEdits:
    """Perubahan opsional per bagian; None = tidak diubah."""

    chief_complaint: Optional[str] = None
    history_of_present_illness: Optional[str] = None
    qa: Optional[List[Dict[str, str]]] = None
    objective_notes: Optional[str] = None
    objective_structured: Optional[List[Dict[str, Any]]] = None
    clinical_summary: Optional[str] = None
    plan_lines: Optional[List[str]] = None
    doctor_instructions: Optional[str] = None


def _text(value: str, label: str) -> str:
    cleaned = value.strip()
    if len(cleaned) > MAX_TEXT:
        raise ValueError(f"{label} terlalu panjang (maksimal {MAX_TEXT} karakter).")
    return cleaned


def _qa(items: List[Dict[str, str]]) -> List[Dict[str, str]]:
    if len(items) > MAX_ITEMS:
        raise ValueError("Terlalu banyak tanya-jawab.")
    return [
        {"question": _text(str(i.get("question", "")), "Pertanyaan"), "answer": _text(str(i.get("answer", "")), "Jawaban")}
        for i in items
        if str(i.get("question", "")).strip()
    ]


def _kept_media(existing: List[Dict[str, Any]], title: str, captured_at: Any) -> Dict[str, Any]:
    """Foto dan penjelasan awam hanya berasal dari catatan tersimpan, tidak dari kiriman klien."""
    for old in existing:
        if old.get("title") == title and old.get("captured_at") == captured_at:
            return {k: old[k] for k in ("image_path", "plain", "lab_rows") if old.get(k)}
    return {}


def _structured(items: List[Dict[str, Any]], existing: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    if len(items) > MAX_ITEMS:
        raise ValueError("Terlalu banyak hasil pemeriksaan.")
    out: List[Dict[str, Any]] = []
    for item in items:
        title = _text(str(item.get("title", "")), "Judul pemeriksaan")
        if not title:
            continue
        lines = [_text(str(x), "Baris pemeriksaan") for x in (item.get("lines") or []) if str(x).strip()]
        metrics = [
            {"label": _text(str(m.get("label", "")), "Label"), "value": _text(str(m.get("value", "")), "Nilai")}
            for m in (item.get("metrics") or [])
            if isinstance(m, dict) and str(m.get("label", "")).strip()
        ]
        entry = {**{k: v for k, v in item.items() if k in {"source_type", "captured_at", "status"}},
                 "title": title, "lines": lines, "metrics": metrics,
                 **_kept_media(existing, title, item.get("captured_at"))}
        sheet = sanitize_answer_sheet({"sections": item.get("answer_sheet") or []})
        if sheet:
            entry["answer_sheet"] = sheet
        out.append(entry)
    return out


def _compose_for_regeneration(record: SoapMedicalRecord) -> str:
    s, o = record.subjective, record.objective
    parts = [f"Keluhan: {s.chief_complaint}".strip()]
    if s.history_of_present_illness:
        parts.append(f"Riwayat: {s.history_of_present_illness}")
    parts.extend(f"Tanya: {q['question']} Jawab: {q['answer']}" for q in s.qa)
    for entry in o.structured:
        parts.append(f"Pemeriksaan {entry.get('title', '')}: " + " ".join(entry.get("lines") or []))
        parts.extend(f"{m['label']}: {m['value']}" for m in entry.get("metrics") or [])
        parts.extend(answer_sheet_lines(entry.get("answer_sheet") or []))
    if o.notes:
        parts.append(f"Catatan pemeriksaan: {o.notes}")
    return "\n".join(p for p in parts if p.strip())


class EditSoapRecordUseCase:
    def __init__(self, soap_repo: BaseSoapRepository, narrator: GenerateSoapNarrativeUseCase) -> None:
        self.soap_repo = soap_repo
        self.narrator = narrator

    async def _owned(self, user_id: str, record_id: str) -> SoapMedicalRecord:
        record = await self.soap_repo.get_soap_record(record_id)
        if record is None:
            raise LookupError("Catatan SOAP tidak ditemukan.")
        if record.user_id != user_id:
            raise PermissionError("Akses ditolak: Anda tidak memiliki izin mengubah catatan SOAP ini.")
        return record

    async def _persist(self, record: SoapMedicalRecord, changes: Dict[str, Any], sections: List[str]) -> SoapMedicalRecord:
        edited = list(dict.fromkeys([*record.edited_sections, *sections]))
        draft = SoapMedicalRecord(**{**record.__dict__, **changes, "edited_sections": edited, "version": record.version + 1})
        final = SoapMedicalRecord(**{**draft.__dict__, "integrity_hash_sha256": calculate_soap_integrity_hash(draft)})
        await self.soap_repo.update_soap_record(final)
        return final

    async def update_sections(self, user_id: str, record_id: str, edits: SoapSectionEdits) -> SoapMedicalRecord:
        record = await self._owned(user_id, record_id)
        changes: Dict[str, Any] = {}
        touched: List[str] = []

        s_changes: Dict[str, Any] = {}
        if edits.chief_complaint is not None:
            s_changes["chief_complaint"] = _text(edits.chief_complaint, "Keluhan")
            s_changes["complaint_pending"] = not s_changes["chief_complaint"] and record.subjective.complaint_pending
        if edits.history_of_present_illness is not None:
            s_changes["history_of_present_illness"] = _text(edits.history_of_present_illness, "Riwayat")
        if edits.qa is not None:
            s_changes["qa"] = _qa(edits.qa)
        if s_changes:
            changes["subjective"] = SubjectiveData(**{**record.subjective.__dict__, **s_changes})
            touched.append("subjective")

        o_changes: Dict[str, Any] = {}
        if edits.objective_notes is not None:
            o_changes["notes"] = _text(edits.objective_notes, "Catatan pemeriksaan")
        if edits.objective_structured is not None:
            o_changes["structured"] = _structured(edits.objective_structured, list(record.objective.structured))
        if o_changes:
            o_changes["omitted_reason"] = ""
            changes["objective"] = ObjectiveData(**{**record.objective.__dict__, **o_changes})
            touched.append("objective")

        if edits.clinical_summary is not None:
            changes["assessment"] = AssessmentData(
                **{**record.assessment.__dict__, "clinical_summary": _text(edits.clinical_summary, "Kesimpulan")}
            )
            touched.append("assessment")

        if edits.plan_lines is not None or edits.doctor_instructions is not None:
            p_changes: Dict[str, Any] = {}
            if edits.plan_lines is not None:
                if len(edits.plan_lines) > MAX_ITEMS:
                    raise ValueError("Terlalu banyak langkah rencana.")
                p_changes["first_aid_and_care"] = [_text(x, "Rencana") for x in edits.plan_lines if x.strip()]
            if edits.doctor_instructions is not None:
                p_changes["doctor_instructions"] = _text(edits.doctor_instructions, "Rencana")
            changes["plan"] = PlanData(**{**record.plan.__dict__, **p_changes})
            touched.append("plan")

        if not touched:
            raise ValueError("Tidak ada perubahan yang dikirim.")
        return await self._persist(record, changes, touched)

    async def regenerate_assessment(self, user_id: str, record_id: str) -> SoapMedicalRecord:
        """Susun ulang A dari isi terbaru. Langsung (tanpa AI), sehingga cepat dan selalu mengikuti editan."""
        record = await self._owned(user_id, record_id)
        if not _compose_for_regeneration(record).strip():
            raise ValueError("Isi catatan masih kosong; isi keluhan atau hasil pemeriksaan dulu.")
        summary = build_reassessment(record.subjective, record.objective)
        assessment = AssessmentData(**{**record.assessment.__dict__, "clinical_summary": summary})
        return await self._persist(record, {"assessment": assessment, "ai_status": "fallback"}, ["assessment"])
