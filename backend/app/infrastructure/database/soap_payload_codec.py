import math
from typing import Any, Dict

from app.domain.entities.soap_record import (
    AssessmentData,
    ObjectiveData,
    PlanData,
    SoapEntry,
    SoapMedicalRecord,
    SubjectiveData,
)
from app.domain.services.soap_integrity import to_jsonable as _domain_to_jsonable

_REQUIRED_STRINGS = (
    "id",
    "record_number",
    "user_id",
    "patient_name",
    "patient_nik_masked",
    "created_at",
    "integrity_hash_sha256",
    "legal_disclaimer",
)
_SECTION_KEYS = ("subjective", "objective", "assessment", "plan")
_NESTED_REQUIRED = {
    "subjective": ("chief_complaint", "history_of_present_illness"),
    "objective": ("vital_signs", "lab_findings", "skin_findings", "wound_findings"),
    "assessment": ("primary_diagnosis", "differential_diagnoses", "triage_urgency", "clinical_summary"),
    "plan": ("prescribed_medications", "first_aid_and_care", "referral_facility", "doctor_instructions"),
}


def to_jsonable(value: Any) -> Any:
    payload = _domain_to_jsonable(value)
    if isinstance(payload, dict):
        for entry in payload.get("entries") or []:
            # Entri lama tetap tersimpan persis seperti sebelumnya: kunci baru hanya ditulis bila berisi.
            for key in ("plain_summary", "basis"):
                if isinstance(entry, dict) and not entry.get(key):
                    entry.pop(key, None)
    return payload


def _strings(value) -> bool:
    return isinstance(value, list) and all(isinstance(item, str) for item in value)


def _finite_number(value) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )


def _check_metadata(payload: Dict[str, Any]) -> None:
    if any(not isinstance(payload.get(key), str) or not payload[key].strip() for key in _REQUIRED_STRINGS):
        raise ValueError("Required SOAP metadata is missing.")
    if not isinstance(payload.get("verification_url"), str):
        raise ValueError("SOAP verification URL is malformed.")
    if any(not isinstance(payload.get(key), dict) for key in _SECTION_KEYS):
        raise ValueError("SOAP sections are malformed.")
    if any(
        any(key not in payload[section] for key in keys)
        for section, keys in _NESTED_REQUIRED.items()
    ):
        raise ValueError("SOAP fields are missing.")


def _build_entries(payload: Dict[str, Any]):
    raw_entries = payload.get("entries") or []
    return [
        SoapEntry(
            entry_id=str(item["entry_id"]),
            created_at=str(item["created_at"]),
            sources=list(item.get("sources") or []),
            subjective_narrative=str(item.get("subjective_narrative", "")),
            objective_narrative=str(item.get("objective_narrative", "")),
            assessment_narrative=str(item.get("assessment_narrative", "")),
            plan_narrative=str(item.get("plan_narrative", "")),
            evidence_refs=list(item.get("evidence_refs") or []),
            ai_status=str(item.get("ai_status", "ai")),
            completeness_warnings=list(item.get("completeness_warnings") or []),
            plain_summary=str(item.get("plain_summary", "")),
            basis=list(item.get("basis") or []),
        )
        for item in raw_entries
    ]


def from_jsonable(payload: Dict[str, Any]) -> SoapMedicalRecord:
    _check_metadata(payload)
    validate_soap_payload(payload)
    entries = _build_entries(payload)
    return SoapMedicalRecord(
        id=str(payload["id"]),
        record_number=str(payload["record_number"]),
        user_id=str(payload["user_id"]),
        consultation_id=payload.get("consultation_id"),
        patient_name=str(payload.get("patient_name", "")),
        patient_nik_masked=str(payload.get("patient_nik_masked", "")),
        patient_age=payload.get("patient_age"),
        patient_gender=payload.get("patient_gender"),
        created_at=str(payload.get("created_at", "")),
        subjective=SubjectiveData(**payload.get("subjective", {})),
        objective=ObjectiveData(**payload.get("objective", {})),
        assessment=AssessmentData(**payload.get("assessment", {})),
        plan=PlanData(**payload.get("plan", {})),
        integrity_hash_sha256=str(payload.get("integrity_hash_sha256", "")),
        verification_url=str(payload.get("verification_url", "")),
        legal_disclaimer=str(payload.get("legal_disclaimer", "")),
        entries=entries,
        unified_summary=str(payload.get("unified_summary", "")),
        version=int(payload.get("version", 1)),
        regular_medications=list(payload.get("regular_medications") or []),
        ai_status=str(payload.get("ai_status", "template")),
        edited_sections=[str(x) for x in (payload.get("edited_sections") or [])],
    )


def _check_section_types(payload: Dict[str, Any]) -> None:
    subjective = payload["subjective"]
    objective = payload["objective"]
    assessment = payload["assessment"]
    plan = payload["plan"]
    if (
        (payload.get("patient_age") is not None and
         (type(payload["patient_age"]) is not int or payload["patient_age"] < 0))
        or (payload.get("patient_gender") is not None and
            (not isinstance(payload["patient_gender"], str) or payload["patient_gender"] not in {"male", "female"}))
        or not isinstance(payload.get("consultation_id"), (str, type(None)))
        or not isinstance(subjective.get("chief_complaint"), str)
        or not isinstance(subjective.get("history_of_present_illness"), str)
        or not _strings(subjective.get("allergies", []))
        or not _strings(subjective.get("chronic_conditions", []))
        or (subjective.get("onset_duration") is not None and not isinstance(subjective["onset_duration"], str))
        or (subjective.get("pain_scale") is not None and
            (type(subjective["pain_scale"]) is not int or not 0 <= subjective["pain_scale"] <= 10))
        or not isinstance(objective.get("vital_signs"), dict)
        or not isinstance(objective.get("lab_findings"), list)
        or (objective.get("skin_findings") is not None and not isinstance(objective["skin_findings"], dict))
        or (objective.get("wound_findings") is not None and not isinstance(objective["wound_findings"], dict))
        or not isinstance(assessment.get("primary_diagnosis"), dict)
        or not isinstance(assessment.get("differential_diagnoses"), list)
        or not isinstance(assessment.get("triage_urgency"), str)
        or assessment["triage_urgency"] not in {"not_assessed", "unknown", "green", "yellow", "red"}
        or (assessment.get("is_emergency") is not None and not isinstance(assessment["is_emergency"], bool))
        or not isinstance(assessment.get("clinical_summary"), str)
        or not _strings(assessment.get("cited_guidelines", []))
        or not isinstance(plan.get("prescribed_medications"), list)
        or any(not isinstance(item, dict) for item in plan["prescribed_medications"])
        or not _strings(plan.get("first_aid_and_care", []))
        or (plan.get("referral_facility") is not None and not isinstance(plan["referral_facility"], dict))
        or not isinstance(plan.get("doctor_instructions"), str)
    ):
        raise ValueError("SOAP sections have invalid field types.")


def _check_lab_findings(objective: Dict[str, Any]) -> None:
    for lab in objective["lab_findings"]:
        if (
            not isinstance(lab, dict)
            or any(not isinstance(lab.get(key), str) for key in ("test_name", "loinc_code", "unit", "status", "ref_range"))
            or not _finite_number(lab.get("value"))
        ):
            raise ValueError("SOAP lab findings are malformed.")


def _check_skin_findings(objective: Dict[str, Any]) -> None:
    skin = objective.get("skin_findings")
    if skin is not None and (
        not isinstance(skin.get("predicted_class"), str)
        or not isinstance(skin.get("risk_level"), str)
        or skin["risk_level"] not in {"unknown", "low", "moderate", "high"}
        or not _finite_number(skin.get("confidence"))
        or not 0 <= skin["confidence"] <= 1
        or not isinstance(skin.get("abcde_score"), str)
    ):
        raise ValueError("SOAP skin findings are malformed.")


def _check_wound_findings(objective: Dict[str, Any]) -> None:
    wound = objective.get("wound_findings")
    if wound is not None and (
        not isinstance(wound.get("wound_type"), str)
        or not isinstance(wound.get("healing_phase"), str)
        or not isinstance(wound.get("estimated_days"), str)
        or (wound.get("infection_signs") is not None and not isinstance(wound["infection_signs"], bool))
        or (wound.get("tetanus_risk") is not None and not isinstance(wound["tetanus_risk"], bool))
        or (wound.get("emergency_level") is not None
            and wound["emergency_level"] not in {"green", "yellow", "red"})
        or (wound.get("clinical_summary") is not None
            and not isinstance(wound["clinical_summary"], str))
    ):
        raise ValueError("SOAP wound findings are malformed.")


def _check_extended_fields(payload: Dict[str, Any]) -> None:
    if "entries" in payload:
        entries = payload["entries"]
        if not isinstance(entries, list) or any(
            not isinstance(entry, dict)
            or not isinstance(entry.get("entry_id"), str)
            or not isinstance(entry.get("created_at"), str)
            for entry in entries
        ):
            raise ValueError("SOAP entries are malformed.")
    if "unified_summary" in payload and not isinstance(payload["unified_summary"], str):
        raise ValueError("SOAP unified_summary is malformed.")
    if "version" in payload and (type(payload["version"]) is not int or payload["version"] < 1):
        raise ValueError("SOAP version is malformed.")
    if "regular_medications" in payload and not _strings(payload["regular_medications"]):
        raise ValueError("SOAP regular_medications are malformed.")
    if "ai_status" in payload and (
        not isinstance(payload["ai_status"], str)
        or payload["ai_status"] not in {"template", "ai", "fallback"}
    ):
        raise ValueError("SOAP ai_status is malformed.")


def validate_soap_payload(payload: Dict[str, Any]) -> None:
    _check_section_types(payload)
    objective = payload["objective"]
    _check_lab_findings(objective)
    _check_skin_findings(objective)
    _check_wound_findings(objective)
    _check_extended_fields(payload)
