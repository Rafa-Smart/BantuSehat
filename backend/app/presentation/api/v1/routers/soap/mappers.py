import re
from typing import Any, Optional

from app.application.use_cases.collect_soap_evidence import SoapSourcesInput
from app.domain.entities.soap_record import SoapEntry, SoapMedicalRecord
from app.domain.services.readable_codes import humanize_codes, humanize_value
from app.presentation.api.v1.schemas.soap_schemas import (
    SoapEntryResponse,
    SoapPreviewResponse,
    SoapSourcesRequest,
)


def _subjective_response(record: SoapMedicalRecord) -> dict:
    duration_text = record.subjective.onset_duration or ""
    duration_match = re.match(r"^(\d+)\s+hari", duration_text.strip(), re.IGNORECASE)
    return {
        "chief_complaint": record.subjective.chief_complaint,
        "history_of_present_illness": record.subjective.history_of_present_illness,
        "duration_days": int(duration_match.group(1)) if duration_match else None,
        "onset_duration": record.subjective.onset_duration,
        "allergies": record.subjective.allergies,
        "chronic_conditions": record.subjective.chronic_conditions,
        "regular_medications": list(getattr(record, "regular_medications", []) or []),
        "pain_scale": record.subjective.pain_scale,
        "source_kind": record.subjective.source_kind,
        "qa": record.subjective.qa,
        "complaint_pending": record.subjective.complaint_pending,
    }


def _objective_response(record: SoapMedicalRecord) -> dict:
    return {
        "vital_signs": record.objective.vital_signs,
        "lab_findings": record.objective.lab_findings,
        "skin_findings": record.objective.skin_findings,
        "wound_findings": record.objective.wound_findings,
        "structured": record.objective.structured,
        "omitted_reason": record.objective.omitted_reason,
        "notes": record.objective.notes,
    }


def _assessment_response(record: SoapMedicalRecord) -> dict:
    return {
        "primary_diagnosis": record.assessment.primary_diagnosis,
        "differential_diagnoses": record.assessment.differential_diagnoses,
        "triage_urgency": record.assessment.triage_urgency,
        "is_emergency": record.assessment.is_emergency,
        "clinical_summary": record.assessment.clinical_summary,
        "cited_guidelines": record.assessment.cited_guidelines,
    }


def _plan_response(record: SoapMedicalRecord) -> dict:
    return {
        "prescribed_medications": record.plan.prescribed_medications,
        "first_aid_and_care": record.plan.first_aid_and_care,
        "referral_facility": record.plan.referral_facility,
        "doctor_instructions": record.plan.doctor_instructions,
    }


def _entry_response(entry: SoapEntry) -> SoapEntryResponse:
    return SoapEntryResponse(
        entry_id=entry.entry_id,
        created_at=entry.created_at,
        sources=entry.sources,
        subjective_narrative=humanize_codes(entry.subjective_narrative or ""),
        objective_narrative=humanize_codes(entry.objective_narrative or ""),
        assessment_narrative=humanize_codes(entry.assessment_narrative or ""),
        plan_narrative=humanize_codes(entry.plan_narrative or ""),
        evidence_refs=entry.evidence_refs,
        ai_status=entry.ai_status,
        completeness_warnings=entry.completeness_warnings,
        plain_summary=humanize_codes(entry.plain_summary or ""),
        basis=humanize_value(entry.basis),
    )


def _soap_record_response(
    record: SoapMedicalRecord,
    latest_medical_profile: Optional[dict[str, Any]] = None,
    share_options: Optional[dict[str, bool]] = None,
) -> SoapPreviewResponse:
    return SoapPreviewResponse(
        record_id=record.id,
        record_number=record.record_number,
        patient_name=record.patient_name,
        patient_nik_masked=record.patient_nik_masked,
        patient_age=record.patient_age,
        patient_gender=record.patient_gender,
        created_at=record.created_at,
        subjective=humanize_value(_subjective_response(record)),
        objective=humanize_value(_objective_response(record)),
        assessment=humanize_value(_assessment_response(record)),
        plan=humanize_value(_plan_response(record)),
        integrity_hash_sha256=record.integrity_hash_sha256,
        verification_url=record.verification_url,
        legal_disclaimer=record.legal_disclaimer,
        latest_medical_profile=latest_medical_profile,
        share_options=share_options,
        entries=[_entry_response(entry) for entry in (getattr(record, "entries", None) or [])],
        unified_summary=humanize_codes(getattr(record, "unified_summary", "") or ""),
        version=getattr(record, "version", 1) or 1,
        regular_medications=list(getattr(record, "regular_medications", []) or []),
        ai_status=getattr(record, "ai_status", "template") or "template",
        edited_sections=list(getattr(record, "edited_sections", []) or []),
    )


def _to_sources_input(user_id: str, sources: SoapSourcesRequest) -> SoapSourcesInput:
    return SoapSourcesInput(
        user_id=user_id,
        consultation_id=sources.consultation_id,
        screening_record_id=sources.screening_record_id,
        measurement_record_ids=list(sources.measurement_record_ids),
        lab_record_ids=list(sources.lab_record_ids),
        skin_record_ids=list(sources.skin_record_ids),
        wound_record_ids=list(sources.wound_record_ids),
        manual_note=sources.manual_note.strip() if sources.manual_note and sources.manual_note.strip() else None,
    )
