"""Konteks chat SOAP harus memuat seluruh bagian rekam dan fakta yang sudah diketahui pasien."""

from app.application.dtos.chat_dtos import ScreeningContextDTO
from app.application.use_cases.soap_chat_context import build_soap_chat_context, merge_soap_into_context
from app.domain.entities.soap_record import (
    AssessmentData,
    ObjectiveData,
    PlanData,
    SoapEntry,
    SoapMedicalRecord,
    SubjectiveData,
)
from app.domain.services.clinical_context_pack import detect_fact_keys


def _record() -> SoapMedicalRecord:
    return SoapMedicalRecord(
        id="rec-1",
        record_number="RM-1",
        user_id="user-1",
        consultation_id=None,
        patient_name="Budi",
        patient_nik_masked="-",
        patient_age=40,
        patient_gender="L",
        created_at="2026-12-18T02:00:00+00:00",
        subjective=SubjectiveData(
            chief_complaint="Ruam gatal",
            history_of_present_illness="Ruam di lengan sejak seminggu",
            allergies=["Penisilin"],
            chronic_conditions=["Hipertensi"],
            onset_duration="7 hari",
            pain_scale=2,
        ),
        objective=ObjectiveData(
            vital_signs={"suhu": "37.2 C", "tensi": "130/85"},
            lab_findings=[{"name": "Gula darah", "value": "140", "unit": "mg/dL"}],
            skin_findings={"lesi": "eritema batas tegas"},
        ),
        assessment=AssessmentData(primary_diagnosis={"name": "Dermatitis kontak"}, triage_urgency="green"),
        plan=PlanData(prescribed_medications=[{"name": "Krim kortikosteroid"}], doctor_instructions="Hindari sabun keras."),
        integrity_hash_sha256="h",
        verification_url="",
        legal_disclaimer="",
        regular_medications=["Amlodipin"],
        entries=[
            SoapEntry(
                entry_id="e1",
                created_at="2026-12-18T08:00:00+00:00",
                sources=[{"source_type": "skin", "title": "Pemindaian kulit"}],
                subjective_narrative="Gatal memburuk malam hari",
            ),
            SoapEntry(
                entry_id="e2",
                created_at="2026-12-18T09:00:00+00:00",
                sources=[{"source_type": "hearing", "title": "Deteksi dini pendengaran"}],
                plain_summary="Pendengaran normal",
            ),
        ],
    )


def test_context_carries_every_clinical_section_not_only_a_summary():
    text = build_soap_chat_context(_record()).summary_highlight

    for needle in (
        "Alergi: Penisilin",
        "Penyakit penyerta: Hipertensi",
        "Obat rutin: Amlodipin",
        "Tanda vital: suhu: 37.2 C; tensi: 130/85",
        "Hasil laboratorium: name: Gula darah; value: 140; unit: mg/dL",
        "Temuan kulit: lesi: eritema batas tegas",
        "Krim kortikosteroid",
        "Hindari sabun keras",
        "Gatal memburuk malam hari",
        "Pemindaian kulit",
        "Pendengaran normal",
    ):
        assert needle in text, needle


def test_known_facts_are_detected_so_the_chat_does_not_ask_them_again():
    ctx = build_soap_chat_context(_record())
    keys = detect_fact_keys(f"{f.question_id} {f.label} {f.answer_summary}" for f in ctx.answered_facts)

    assert {"allergy", "comorbidity", "medication", "duration", "pain"} <= keys


def test_merge_keeps_journey_facts_and_adds_missing_soap_facts():
    journey = ScreeningContextDTO(module_id="dengue", module_title="Skrining", known_pain_scale=5)
    merged = merge_soap_into_context(journey, build_soap_chat_context(_record()))

    ids = [f.question_id for f in merged.answered_facts]
    assert ids.count("allergy") == 1
    assert "medication" in ids
    assert merged.known_pain_scale == 5
    assert merged.module_id == "dengue"
