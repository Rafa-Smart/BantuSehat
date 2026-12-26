"""Tahap 1 SOAP: tanya-jawab wawancara, hasil pemeriksaan terstruktur, edit bagian, dan kesimpulan ulang."""

import pytest

from app.application.use_cases.collect_soap_evidence import CollectSoapEvidenceUseCase, SoapSourcesInput
from app.application.use_cases.edit_soap_record import EditSoapRecordUseCase, SoapSectionEdits
from app.application.use_cases.generate_soap_narrative import GenerateSoapNarrativeUseCase
from app.application.use_cases.save_to_soap import SaveToSoapInput, SaveToSoapUseCase
from app.domain.entities.soap_evidence import EvidenceBundle, EvidenceItem
from app.domain.screening.module_lookup import build_interview_qa, find_module_by_title
from app.domain.services.soap_integrity import calculate_soap_integrity_hash
from app.domain.services.soap_sections import classify_source_kind, build_subjective_qa
from tests.test_soap_collector_narrative_and_save import FakeSoapRepository


def _item(source_type: str, facts: dict, title: str = "x") -> EvidenceItem:
    return EvidenceItem(source_type, f"{source_type}-1", "2026-12-07T01:00:00+00:00", title, facts, "complete")


def test_classify_source_kind() -> None:
    assert classify_source_kind(EvidenceBundle({}, [_item("screening", {})])) == "interview"
    assert classify_source_kind(EvidenceBundle({}, [_item("measurement", {})])) == "detection"
    assert classify_source_kind(EvidenceBundle({}, [_item("lab", {})])) == "scan"
    assert classify_source_kind(EvidenceBundle({}, [_item("screening", {}), _item("lab", {})])) == "mixed"
    assert classify_source_kind(EvidenceBundle({}, [_item("manual_note", {})])) == "manual"


def test_interview_answers_become_question_and_answer() -> None:
    module = find_module_by_title("Skrining Risiko Anemia & Kekurangan Zat Besi (WHO & Kemenkes)")
    assert module is not None
    q = module["questions"][0]
    qa = build_interview_qa(module, {q["id"]: q["options"][1]["value"], "tidak_ada": "x"})
    assert qa == [{"question": q["text_plain"], "answer": q["options"][1]["label"]}]
    assert build_interview_qa(None, {"a": 1}) == []


def test_chat_messages_pair_ai_question_with_patient_answer() -> None:
    chat = _item("consultation", {"messages": [
        {"sender": "AI", "content": "Sudah berapa hari?"},
        {"sender": "pasien", "content": "Tiga hari."},
    ]})
    assert build_subjective_qa(EvidenceBundle({}, [chat])) == [{"question": "Sudah berapa hari?", "answer": "Tiga hari."}]


def test_legacy_hash_unchanged_when_new_fields_empty() -> None:
    from app.domain.entities.soap_record import (
        AssessmentData, ObjectiveData, PlanData, SoapMedicalRecord, SubjectiveData,
    )
    from app.domain.services.soap_integrity import to_jsonable
    rec = SoapMedicalRecord(
        id="r", record_number="RM-1", user_id="u", consultation_id=None, patient_name="P",
        patient_nik_masked="-", patient_age=None, patient_gender=None, created_at="t",
        subjective=SubjectiveData("k", "h"), objective=ObjectiveData(), assessment=AssessmentData({}),
        plan=PlanData(), integrity_hash_sha256="x", verification_url="", legal_disclaimer="d",
    )
    base = calculate_soap_integrity_hash(rec)
    with_qa = SoapMedicalRecord(**{**rec.__dict__, "subjective": SubjectiveData("k", "h", qa=[{"question": "a", "answer": "b"}])})
    assert calculate_soap_integrity_hash(with_qa) != base
    assert "qa" in to_jsonable(with_qa.subjective)


async def _saved(repo: FakeSoapRepository, sources: SoapSourcesInput):
    save = SaveToSoapUseCase(repo, CollectSoapEvidenceUseCase(repo), GenerateSoapNarrativeUseCase(None))
    return (await save.execute(SaveToSoapInput(user_id="user-1", mode="new", sources=sources))).record


@pytest.mark.asyncio
async def test_detection_record_has_structured_objective_and_pending_complaint() -> None:
    repo = FakeSoapRepository()
    record = await _saved(repo, SoapSourcesInput(user_id="user-1", measurement_record_ids=["m-1"]))
    assert record.subjective.source_kind == "detection"
    assert record.subjective.complaint_pending is True
    assert record.subjective.chief_complaint == ""
    assert record.objective.structured and record.objective.structured[0]["lines"]
    assert record.objective.omitted_reason == ""


@pytest.mark.asyncio
async def test_interview_record_keeps_qa_and_omits_objective() -> None:
    repo = FakeSoapRepository()
    record = await _saved(repo, SoapSourcesInput(user_id="user-1", consultation_id="cons-1"))
    assert record.subjective.source_kind == "interview"
    assert record.subjective.qa == []  # pesan fake: jawaban pasien datang sebelum pertanyaan AI, tidak ada pasangan
    assert record.objective.structured == []
    assert "wawancara AI" in record.objective.omitted_reason


@pytest.mark.asyncio
async def test_edit_sections_bumps_version_rehashes_and_blocks_other_users() -> None:
    repo = FakeSoapRepository()
    record = await _saved(repo, SoapSourcesInput(user_id="user-1", measurement_record_ids=["m-1"]))
    edit = EditSoapRecordUseCase(repo, GenerateSoapNarrativeUseCase(None))
    updated = await edit.update_sections(
        "user-1", record.id,
        SoapSectionEdits(chief_complaint="  Pusing pagi hari ", objective_notes="Diukur setelah duduk 5 menit"),
    )
    assert updated.version == record.version + 1
    assert updated.subjective.chief_complaint == "Pusing pagi hari"
    assert updated.subjective.complaint_pending is False
    assert updated.objective.notes.startswith("Diukur")
    assert set(updated.edited_sections) == {"subjective", "objective"}
    assert updated.integrity_hash_sha256 == calculate_soap_integrity_hash(updated)
    assert updated.integrity_hash_sha256 != record.integrity_hash_sha256
    with pytest.raises(PermissionError):
        await edit.update_sections("user-2", record.id, SoapSectionEdits(chief_complaint="x"))
    with pytest.raises(ValueError):
        await edit.update_sections("user-1", record.id, SoapSectionEdits())
    with pytest.raises(ValueError):
        await edit.update_sections("user-1", record.id, SoapSectionEdits(chief_complaint="a" * 4001))


@pytest.mark.asyncio
async def test_regenerate_assessment_uses_edited_content_with_fallback() -> None:
    repo = FakeSoapRepository()
    record = await _saved(repo, SoapSourcesInput(user_id="user-1", measurement_record_ids=["m-1"]))
    edit = EditSoapRecordUseCase(repo, GenerateSoapNarrativeUseCase(None))
    await edit.update_sections("user-1", record.id, SoapSectionEdits(chief_complaint="Dada terasa sesak"))
    regenerated = await edit.regenerate_assessment("user-1", record.id)
    assert regenerated.ai_status == "fallback"
    assert "assessment" in regenerated.edited_sections
    assert regenerated.assessment.clinical_summary.strip()
    assert regenerated.integrity_hash_sha256 == calculate_soap_integrity_hash(regenerated)
