"""Record variants for byte-for-byte characterization of MedicalDocumentRenderer (Task 7)."""

from dataclasses import replace

from app.domain.entities.soap_record import AssessmentData, ObjectiveData, PlanData, SubjectiveData
from soap_fixtures import full_record, minimal_record

_FULL = full_record()
_WOUND = dict(_FULL.objective.wound_findings)


def _wound(**changes):
    data = dict(_WOUND)
    data.update(changes)
    return replace(_FULL, objective=replace(_FULL.objective, wound_findings=data))


def _plan(**changes):
    return replace(_FULL, plan=replace(_FULL.plan, **changes))


def _assess(**changes):
    return replace(_FULL, assessment=replace(_FULL.assessment, **changes))


VARIANTS = {
    "full": _FULL,
    "minimal": minimal_record(),
    "urgency_green": _assess(triage_urgency="green"),
    "urgency_yellow": _assess(triage_urgency="yellow"),
    "urgency_unknown": _assess(triage_urgency="unknown"),
    "urgency_not_assessed": _assess(triage_urgency="not_assessed"),
    "diagnosis_defaults": _assess(primary_diagnosis={}, cited_guidelines=[], clinical_summary=""),
    "lab_none_and_statuses": replace(_FULL, objective=replace(_FULL.objective, lab_findings=[
        {"test_name": "Tanpa kode"}, {"test_name": "T", "status": "normal", "value": 1, "unit": "u"},
        {"status": "PANIC", "value": "<5 & >2"}, {"test_name": "X", "status": "high", "loinc_code": "1-1"},
    ])),
    "skin_only": replace(_FULL, objective=replace(_FULL.objective, wound_findings=None)),
    "skin_defaults": replace(_FULL, objective=replace(_FULL.objective, wound_findings=None, skin_findings={"abcde_score": ""})),
    "wound_only": replace(_FULL, objective=replace(_FULL.objective, skin_findings=None)),
    "wound_infection_false": _wound(infection_signs=False),
    "wound_infection_unknown": _wound(infection_signs=None),
    "wound_phase_unrated": _wound(healing_phase=" Belum Dinilai "),
    "wound_phase_none_days_unrated": _wound(healing_phase=None, estimated_days=" BELUM DIPERKIRAKAN "),
    "wound_phase_empty_days_none": _wound(healing_phase="", estimated_days=None),
    "wound_days_int": _wound(estimated_days=0, healing_phase="Proliferasi <fase>"),
    "wound_tetanus_false_green": _wound(tetanus_risk=False, emergency_level="green"),
    "wound_tetanus_none_red": _wound(tetanus_risk=None, emergency_level="red"),
    "wound_emergency_unknown": _wound(emergency_level="ungu"),
    "wound_summary_blank": _wound(clinical_summary="   "),
    "wound_summary_not_str": _wound(clinical_summary=12),
    "wound_empty_dict_is_falsy": replace(_FULL, objective=replace(_FULL.objective, wound_findings={})),
    "meds_empty": _plan(prescribed_medications=[]),
    "meds_bebas_terbatas": _plan(prescribed_medications=[
        {"generic_name": "Antasida", "drug_class": "Bebas Terbatas", "dosage": "2x1", "is_prescription": True}]),
    "first_aid_empty": _plan(first_aid_and_care=[]),
    "referral_none": _plan(referral_facility=None),
    "referral_minimal": _plan(referral_facility={"facility_name": "Klinik"}),
    "referral_not_er": _plan(referral_facility={"facility_name": "PKM", "is_emergency_room": False,
                                                "phone": "", "source": "", "distance_km": 0}),
    "allergies_chronic_empty": replace(_FULL, subjective=SubjectiveData(chief_complaint="a", history_of_present_illness="b")),
    "gender_female_age_zero": replace(_FULL, patient_gender="female", patient_age=0),
    "gender_none": replace(_FULL, patient_gender=None, patient_age=None),
    "no_unified_summary": replace(_FULL, unified_summary="", regular_medications=[]),
    "unescaped_header_fields": replace(_FULL, record_number="RME<&>1", created_at="2026 <now>",
                                       integrity_hash_sha256="<h&sh>"),
    "empty_objective_plan": replace(minimal_record(), objective=ObjectiveData(), plan=PlanData(),
                                    assessment=AssessmentData(primary_diagnosis={"name": "Hanya nama"})),
}
