"""Unit tests for SOAP evidence validator, de-identified profile builder, and integrity hash backward compatibility."""

from datetime import datetime, timedelta, timezone
import pytest

from app.domain.entities.soap_record import (
    AssessmentData,
    ObjectiveData,
    PlanData,
    SoapEntry,
    SoapMedicalRecord,
    SubjectiveData,
)
from app.domain.services.soap_evidence_validator import (
    build_deidentified_profile,
    validate_evidence_item,
)
from app.domain.services.soap_integrity import calculate_soap_integrity_hash
from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository


def _make_legacy_soap_record() -> SoapMedicalRecord:
    return SoapMedicalRecord(
        id="soap-legacy-1",
        record_number="RME-2026-0001",
        user_id="user-1",
        consultation_id="cons-1",
        patient_name="Budi Santoso",
        patient_nik_masked="3201********0001",
        patient_age=40,
        patient_gender="male",
        created_at="2026-10-01T10:00:00+00:00",
        subjective=SubjectiveData(
            chief_complaint="Demam 3 hari",
            history_of_present_illness="Demam sejak 3 hari lalu",
            allergies=["Penisilin"],
            chronic_conditions=["Hipertensi"],
        ),
        objective=ObjectiveData(vital_signs={"suhu": "38.5 C"}),
        assessment=AssessmentData(primary_diagnosis={"icd10": "-", "name": "Belum dinilai"}),
        plan=PlanData(first_aid_and_care=["Istirahat"]),
        integrity_hash_sha256="placeholder",
        verification_url="https://www.bantusehat.web.id/verifikasi/soap-legacy-1",
        legal_disclaimer="Disclaimer",
    )


def test_build_deidentified_profile_strips_pii_and_placeholders() -> None:
    raw = {
        "full_name": "Siti Aminah",
        "nik": "3201123456789012",
        "address": "Jl. Merdeka 10",
        "phone_number": "08123456789",
        "age": 34,
        "gender": "female",
        "allergies": ["Belum tercatat", "Udang", "udang"],
        "chronic_conditions": ["-", "Asma"],
        "regular_medications": ["Salbutamol inhaler"],
    }
    profile, warnings = build_deidentified_profile(raw)

    assert "full_name" not in profile
    assert "nik" not in profile
    assert "address" not in profile
    assert "phone_number" not in profile
    assert profile["age"] == 34
    assert profile["gender"] == "female"
    assert profile["allergies"] == ["Udang"]
    assert profile["chronic_conditions"] == ["Asma"]
    assert profile["regular_medications"] == ["Salbutamol inhaler"]
    assert warnings == []


def test_build_deidentified_profile_reports_missing_fields_without_placeholders() -> None:
    profile, warnings = build_deidentified_profile({"allergies": ["Belum tercatat"]})
    assert profile["allergies"] == []
    assert any("Usia" in w for w in warnings)
    assert any("alergi" in w.lower() for w in warnings)
    assert any("obat rutin" in w.lower() for w in warnings)


def test_validate_evidence_item_rejects_foreign_owner() -> None:
    with pytest.raises(PermissionError):
        validate_evidence_item(
            source_type="lab",
            source_id="lab-1",
            owner_user_id="user-other",
            current_user_id="user-1",
            captured_at="2026-12-06T08:00:00+00:00",
            title="Lab Darah",
            facts={"test_name": "Hb", "value": 13.5, "unit": "g/dL", "ref_range": "12-16"},
        )


def test_validate_evidence_item_rejects_stale_unselected_measurement() -> None:
    now = datetime(2026, 12, 7, tzinfo=timezone.utc)
    old_date = (now - timedelta(days=45)).isoformat()

    with pytest.raises(ValueError, match="30 hari"):
        validate_evidence_item(
            source_type="measurement",
            source_id="m-old",
            owner_user_id="user-1",
            current_user_id="user-1",
            captured_at=old_date,
            title="Tes Penglihatan",
            facts={"instrument": "visual_acuity", "metrics": {"score": "6/6"}},
            explicitly_selected=False,
            now=now,
        )

    explicit_item = validate_evidence_item(
        source_type="measurement",
        source_id="m-old",
        owner_user_id="user-1",
        current_user_id="user-1",
        captured_at=old_date,
        title="Tes Penglihatan",
        facts={"instrument": "visual_acuity", "metrics": {"score": "6/6"}},
        explicitly_selected=True,
        now=now,
    )
    assert explicit_item.quality == "partial"
    assert any("30 hari" in m for m in explicit_item.missing)


def test_validate_evidence_item_marks_partial_when_required_fields_missing() -> None:
    item = validate_evidence_item(
        source_type="lab",
        source_id="lab-2",
        owner_user_id="user-1",
        current_user_id="user-1",
        captured_at="2026-12-06T10:00:00+00:00",
        title="Lab Gula Darah",
        facts={"test_name": "GDP", "value": 110, "unit": "", "ref_range": ""},
    )
    assert item.quality == "partial"
    assert any("Satuan" in m for m in item.missing)
    assert any("Rentang" in m for m in item.missing)


def test_legacy_soap_integrity_hash_remains_identical() -> None:
    repo = SupabaseSoapRepository()
    legacy = _make_legacy_soap_record()
    expected_hash = calculate_soap_integrity_hash(legacy)
    assert repo._calculate_integrity_hash(legacy) == expected_hash

    payload = repo._to_jsonable(legacy)
    # Remove v2 defaults to simulate an old stored row
    for key in ("entries", "unified_summary", "version", "regular_medications", "ai_status"):
        payload.pop(key, None)
    payload["integrity_hash_sha256"] = expected_hash

    restored = repo._from_jsonable(payload)
    assert restored.entries == []
    assert restored.version == 1
    assert restored.ai_status == "template"
    assert repo._calculate_integrity_hash(restored) == expected_hash


def test_extended_v2_soap_roundtrip_and_hash() -> None:
    repo = SupabaseSoapRepository()
    entry = SoapEntry(
        entry_id="entry-1",
        created_at="2026-12-07T01:00:00+00:00",
        sources=[{"source_type": "consultation", "source_id": "cons-1", "title": "Chat AI"}],
        subjective_narrative="Pasien mengeluh demam...",
        objective_narrative="Suhu 38.5 C...",
        assessment_narrative="Pertimbangan klinis...",
        plan_narrative="- Pantau suhu...",
        evidence_refs=["consultation:cons-1"],
        ai_status="ai",
    )
    base = _make_legacy_soap_record()
    v2_record = SoapMedicalRecord(
        **{
            **base.__dict__,
            "entries": [entry],
            "unified_summary": "Ringkasan terpadu pasien.",
            "version": 2,
            "regular_medications": ["Amlodipine 5mg"],
            "ai_status": "ai",
        }
    )
    v2_hash = calculate_soap_integrity_hash(v2_record)
    payload = repo._to_jsonable(v2_record)
    payload["integrity_hash_sha256"] = v2_hash

    restored = repo._from_jsonable(payload)
    assert len(restored.entries) == 1
    assert restored.entries[0].entry_id == "entry-1"
    assert restored.unified_summary == "Ringkasan terpadu pasien."
    assert restored.version == 2
    assert restored.regular_medications == ["Amlodipine 5mg"]
    assert restored.ai_status == "ai"
    assert repo._calculate_integrity_hash(restored) == v2_hash
