from dataclasses import dataclass, field
from typing import List, Optional, Dict, Any

@dataclass(frozen=True)
class SubjectiveData:
    chief_complaint: str
    history_of_present_illness: str
    allergies: List[str] = field(default_factory=list)
    chronic_conditions: List[str] = field(default_factory=list)
    onset_duration: Optional[str] = None
    pain_scale: Optional[int] = None

@dataclass(frozen=True)
class ObjectiveData:
    vital_signs: Dict[str, Any] = field(default_factory=dict)
    lab_findings: List[Dict[str, Any]] = field(default_factory=list)
    skin_findings: Optional[Dict[str, Any]] = None
    wound_findings: Optional[Dict[str, Any]] = None

@dataclass(frozen=True)
class AssessmentData:
    primary_diagnosis: Dict[str, str]  # {"icd10": "A90", "name": "Dengue Fever"}
    differential_diagnoses: List[Dict[str, str]] = field(default_factory=list)
    triage_urgency: str = "unknown"  # unknown, green, yellow, red
    is_emergency: Optional[bool] = None
    clinical_summary: str = ""
    cited_guidelines: List[str] = field(default_factory=list)

@dataclass(frozen=True)
class PlanData:
    prescribed_medications: List[Dict[str, Any]] = field(default_factory=list)
    first_aid_and_care: List[str] = field(default_factory=list)
    referral_facility: Optional[Dict[str, Any]] = None
    doctor_instructions: str = ""

@dataclass(frozen=True)
class SoapEntry:
    """Single dated, immutable clinical encounter entry appended to a SOAP record."""

    entry_id: str
    created_at: str
    sources: List[Dict[str, Any]] = field(default_factory=list)
    subjective_narrative: str = ""
    objective_narrative: str = ""
    assessment_narrative: str = ""
    plan_narrative: str = ""
    evidence_refs: List[str] = field(default_factory=list)
    ai_status: str = "ai"  # "ai" | "fallback"
    completeness_warnings: List[str] = field(default_factory=list)
    plain_summary: str = ""
    basis: List[Dict[str, Any]] = field(default_factory=list)


@dataclass(frozen=True)
class SoapMedicalRecord:
    id: str
    record_number: str
    user_id: str
    consultation_id: Optional[str]
    patient_name: str
    patient_nik_masked: str
    patient_age: Optional[int]
    patient_gender: Optional[str]
    created_at: str
    subjective: SubjectiveData
    objective: ObjectiveData
    assessment: AssessmentData
    plan: PlanData
    integrity_hash_sha256: str
    verification_url: str
    legal_disclaimer: str
    entries: List[SoapEntry] = field(default_factory=list)
    unified_summary: str = ""
    version: int = 1
    regular_medications: List[str] = field(default_factory=list)
    ai_status: str = "template"  # "template" (legacy) | "ai" | "fallback"
