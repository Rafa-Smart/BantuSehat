"""Shared SOAP record builders for the Task 7 characterization tests."""

from types import SimpleNamespace

from app.domain.entities.soap_record import (
    AssessmentData, ObjectiveData, PlanData, SoapEntry, SoapMedicalRecord, SubjectiveData,
)

HASH = "a" * 64


def full_record(**overrides) -> SoapMedicalRecord:
    """A SOAP record exercising every optional field, with HTML-sensitive Indonesian text."""
    fields = dict(
        id="soap-1",
        record_number="RME-2026-0001",
        user_id="user-1",
        consultation_id="11111111-1111-1111-1111-111111111111",
        patient_name="Budi <Santoso> & \"Putra\" O'Neil",
        patient_nik_masked="3201************",
        patient_age=42,
        patient_gender="male",
        created_at="2026-03-15T10:30:45+07:00",
        subjective=SubjectiveData(
            chief_complaint="Nyeri dada <kiri> & sesak \"berat\"",
            history_of_present_illness="Sejak 3 hari yang lalu, demam & batuk; 'pilek' ringan.",
            allergies=["Penisilin", "Udang & kerang"],
            chronic_conditions=["Hipertensi", "Diabetes <tipe 2>"],
            onset_duration="3 hari yang lalu",
            pain_scale=7,
        ),
        objective=ObjectiveData(
            vital_signs={"temperature_c": 38.5, "heart_rate": 98},
            lab_findings=[
                {"test_name": "Hemoglobin <Hb>", "loinc_code": "718-7", "value": 9.5,
                 "unit": "g/dL", "ref_range": "13.0 - 17.0", "status": "low"},
                {"test_name": "Glukosa & Puasa", "loinc_code": "1558-6", "value": 250,
                 "unit": "mg/dL", "ref_range": "70-100", "status": "high"},
                {"test_name": "Kreatinin", "loinc_code": "2160-0", "value": 1.0,
                 "unit": "mg/dL", "ref_range": "0.7-1.3", "status": "normal"},
                {"test_name": "Kalium", "loinc_code": "2823-3", "value": 7.1, "unit": "mmol/L", "ref_range": "3.5-5.1", "status": "panic"},
            ],
            skin_findings={"predicted_class": "Melanoma <dugaan>", "risk_level": "high",
                           "confidence": 0.82, "abcde_score": "A2 B1 & C3"},
            wound_findings={"wound_type": "Luka sayat \"dalam\"", "healing_phase": "Inflamasi",
                            "estimated_days": "14 hari", "infection_signs": True,
                            "tetanus_risk": True, "emergency_level": "yellow",
                            "clinical_summary": "  Luka <tepi> rapi & bersih.  "},
        ),
        assessment=AssessmentData(
            primary_diagnosis={"icd10": "I20.9", "name": "Angina <pektoris> & nyeri"},
            differential_diagnoses=[{"icd10": "R07.4", "name": "Nyeri dada"}],
            triage_urgency="red",
            is_emergency=True,
            clinical_summary="Dugaan sindrom koroner; rujuk segera ke IGD > 'terdekat'.",
            cited_guidelines=["PNPK Kardiologi <2023>", "KMK & lainnya"],
        ),
        plan=PlanData(
            prescribed_medications=[
                {"generic_name": "Paracetamol", "drug_class": "Bebas", "dosage": "500 mg 3x1",
                 "is_prescription": False},
                {"generic_name": "Amoksisilin <500>", "drug_class": "Keras", "dosage": "3x1 & habiskan",
                 "is_prescription": True},
                {"generic_name": "Vitamin"},
            ],
            first_aid_and_care=["Istirahat <total>", "Minum air & jaga \"hidrasi\""],
            referral_facility={"facility_name": "RSUD Dr. Soetomo <IGD>", "address": "Jl. Mayjen Prof. Dr. Moestopo No. 6-8 & sekitar",
                               "phone": "031-5501078", "source": "Kemenkes", "is_emergency_room": True,
                               "distance_km": 2.4, "google_maps_url": "https://maps.example/?q=a&b=\"c\""},
            doctor_instructions="Segera ke IGD.",
        ),
        integrity_hash_sha256=HASH,
        verification_url="https://example.test/verify/soap-1",
        legal_disclaimer="Dokumen ini <bukan> RME resmi & \"tidak sah\" tanpa dokter.",
        entries=[
            SoapEntry(
                entry_id="entry-1", created_at="2026-03-15T10:30:45+07:00",
                sources=[{"type": "lab", "id": "L1"}],
                subjective_narrative="S", objective_narrative="O",
                assessment_narrative="A", plan_narrative="P",
                evidence_refs=["lab:L1"], ai_status="fallback",
                completeness_warnings=["Data kurang"],
            ),
        ],
        unified_summary="Ringkasan <terpadu> & 'lengkap' — pasien Indonesia: ñandú, é.",
        version=3,
        regular_medications=["Amlodipin 5 mg", "Metformin & Glimepirid"],
        ai_status="ai",
    )
    fields.update(overrides)
    return SoapMedicalRecord(**fields)


def minimal_record(**overrides) -> SoapMedicalRecord:
    fields = dict(
        id="soap-min",
        record_number="RME-MIN",
        user_id="user-1",
        consultation_id=None,
        patient_name="Siti",
        patient_nik_masked="Belum tersedia",
        patient_age=None,
        patient_gender=None,
        created_at="2026-01-01T00:00:00+07:00",
        subjective=SubjectiveData(chief_complaint="Batuk", history_of_present_illness="Tidak ada"),
        objective=ObjectiveData(),
        assessment=AssessmentData(primary_diagnosis={}),
        plan=PlanData(),
        integrity_hash_sha256=HASH,
        verification_url="",
        legal_disclaimer="Disclaimer",
    )
    fields.update(overrides)
    return SoapMedicalRecord(**fields)


def legacy_object(record: SoapMedicalRecord, **drop) -> SimpleNamespace:
    """Duck-typed record without the v2 attributes (exercises the getattr defaults)."""
    data = {k: getattr(record, k) for k in (
        "id", "record_number", "user_id", "consultation_id", "patient_name", "patient_nik_masked",
        "patient_age", "patient_gender", "created_at", "subjective", "objective", "assessment",
        "plan", "integrity_hash_sha256", "verification_url", "legal_disclaimer")}
    data.update(drop)
    return SimpleNamespace(**data)
