"""SOAP preview steps 1-2: patient profile and the Subjective section."""

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Callable, Dict, List, Optional

from app.application.dtos.soap_dtos import GenerateSoapInput
from app.domain.entities.soap_record import SubjectiveData
from app.domain.repositories.base_soap_repository import BaseSoapRepository

NOT_RECORDED = "Belum tercatat"


@dataclass(frozen=True)
class PatientProfile:
    full_name: str
    age: Optional[int]
    gender: Optional[str]
    allergies: Any
    chronic_conditions: Any


@dataclass(frozen=True)
class SubjectivePhase:
    """Subjective section plus the values later phases need."""

    data: SubjectiveData
    duration_days: Optional[int]
    urgency: str
    is_emergency: Optional[bool]
    cited_sources: List[str]
    consultation: Optional[Dict[str, Any]]
    screening_record: Optional[Dict[str, Any]]
    manual_note: str


@dataclass
class _SubjectiveDraft:
    chief_complaint: str = NOT_RECORDED
    urgency: str = "not_assessed"
    is_emergency: Optional[bool] = None
    cited_sources: List[str] = field(default_factory=list)
    history_present: str = NOT_RECORDED
    duration_days: Optional[int] = None
    pain_scale: Optional[int] = None


def calculate_age(birth_date_str: str) -> Optional[int]:
    try:
        born = datetime.strptime(birth_date_str, "%Y-%m-%d")
        today = datetime.now()
        return today.year - born.year - ((today.month, today.day) < (born.month, born.day))
    except (TypeError, ValueError):
        return None


async def load_patient_profile(
    soap_repo: BaseSoapRepository, user_id: str, age_of: Callable[[str], Optional[int]]
) -> PatientProfile:
    """Step 1: read the patient profile with the preview's placeholders for missing fields."""
    profile = await soap_repo.get_patient_profile(user_id)
    full_name = profile.get("full_name") or NOT_RECORDED
    birth_date = profile.get("birth_date")
    age = age_of(birth_date) if birth_date else None
    gender = profile.get("gender") or None
    allergies = profile.get("allergies") or [NOT_RECORDED]
    chronic = profile.get("chronic_conditions") or [NOT_RECORDED]
    return PatientProfile(full_name, age, gender, allergies, chronic)


def _valid_int_or_none(value: Any, upper: int) -> Optional[int]:
    if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= upper:
        return None
    return value


def _apply_consultation(draft: _SubjectiveDraft, cons: Dict[str, Any]) -> None:
    draft.chief_complaint = cons.get("chief_complaint") or draft.chief_complaint
    draft.urgency = cons.get("urgency") or draft.urgency
    draft.is_emergency = cons.get("is_emergency", draft.is_emergency)
    if cons.get("cited_sources"):
        raw_cited_sources = cons.get("cited_sources")
        if isinstance(raw_cited_sources, list) and all(
            isinstance(source, str) for source in raw_cited_sources
        ):
            draft.cited_sources = raw_cited_sources
    patient_messages = cons.get("patient_messages", [])
    if not isinstance(patient_messages, list) or any(
        not isinstance(message, str) for message in patient_messages
    ):
        raise ValueError("Riwayat pesan pasien pada konsultasi tidak valid.")
    if patient_messages:
        draft.history_present = " ".join(
            message.strip() for message in patient_messages if message.strip()
        )[:8000]
    draft.duration_days = _valid_int_or_none(cons.get("duration_days"), 365)
    draft.pain_scale = _valid_int_or_none(cons.get("pain_scale"), 10)


def _apply_screening(draft: _SubjectiveDraft, screening_record: Dict[str, Any]) -> None:
    screening_parts = [
        f"Skrining {screening_record['module_title']} — risiko {screening_record['risk_level']}, skor {screening_record['score']}.",
        screening_record["summary"],
    ]
    if screening_record.get("red_flags"):
        screening_parts.append("Tanda bahaya: " + "; ".join(screening_record["red_flags"]))
    screening_summary = " ".join(part.strip() for part in screening_parts if part and part.strip())
    if draft.chief_complaint == NOT_RECORDED:
        draft.chief_complaint = (
            screening_record.get("title")
            or screening_record.get("module_title")
            or draft.chief_complaint
        )
    if draft.history_present == NOT_RECORDED:
        draft.history_present = screening_summary[:8000]
    elif screening_summary:
        draft.history_present = f"{draft.history_present} | {screening_summary}"[:8000]
    if draft.urgency == "not_assessed":
        draft.urgency = "red" if screening_record["risk_level"] == "emergency" else "unknown"
    if draft.is_emergency is None:
        draft.is_emergency = screening_record["risk_level"] == "emergency"


def _apply_manual_note(draft: _SubjectiveDraft, manual_note: str) -> None:
    # Keluhan yang ditulis pasien selalu menjadi keluhan utama, mengalahkan judul skrining/konsultasi.
    draft.chief_complaint = manual_note.splitlines()[0][:200]
    if draft.history_present == NOT_RECORDED:
        draft.history_present = f"Catatan pasien: {manual_note}"[:8000]
    else:
        draft.history_present = f"{draft.history_present} | Catatan pasien: {manual_note}"[:8000]


async def collect_subjective(
    soap_repo: BaseSoapRepository, inp: GenerateSoapInput, profile: PatientProfile
) -> SubjectivePhase:
    """Step 2: consultation, latest screening and manual note merged into the Subjective section."""
    draft = _SubjectiveDraft()
    cons = None
    if inp.consultation_id:
        cons = await soap_repo.get_consultation_data(inp.user_id, inp.consultation_id)
        if cons:
            _apply_consultation(draft, cons)

    screening_record = await soap_repo.get_latest_screening_record(inp.user_id)
    if screening_record:
        _apply_screening(draft, screening_record)

    manual_note = (inp.manual_note or "").strip()[:2000]
    if manual_note:
        _apply_manual_note(draft, manual_note)

    if draft.history_present == NOT_RECORDED and draft.chief_complaint != NOT_RECORDED:
        draft.history_present = draft.chief_complaint

    data = SubjectiveData(
        chief_complaint=draft.chief_complaint,
        history_of_present_illness=draft.history_present,
        allergies=profile.allergies,
        chronic_conditions=profile.chronic_conditions,
        onset_duration=f"{draft.duration_days} hari" if draft.duration_days is not None else None,
        pain_scale=draft.pain_scale,
    )
    return SubjectivePhase(
        data=data, duration_days=draft.duration_days, urgency=draft.urgency,
        is_emergency=draft.is_emergency, cited_sources=draft.cited_sources,
        consultation=cons, screening_record=screening_record, manual_note=manual_note,
    )
