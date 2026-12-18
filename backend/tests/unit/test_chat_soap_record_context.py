"""Konteks chat dari rekam SOAP lengkap: pemetaan, kepemilikan, dan integrasi di use case chat."""

import pytest

from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.dtos.triage_dtos import TriageEvaluationOutput
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.application.use_cases.soap_chat_context import (
    ResolveSoapChatContextUseCase,
    build_soap_chat_context,
)
from app.domain.entities.soap_record import (
    AssessmentData,
    ObjectiveData,
    PlanData,
    SoapMedicalRecord,
    SubjectiveData,
)
from app.domain.entities.triage import TriageUrgency


def _record(**overrides) -> SoapMedicalRecord:
    base = dict(
        id="rec-1",
        record_number="RM-20260115-ABC123",
        user_id="user-1",
        consultation_id=None,
        patient_name="Budi Santoso",
        patient_nik_masked="Belum tersedia",
        patient_age=34,
        patient_gender="L",
        created_at="2026-01-15T02:00:00+00:00",
        subjective=SubjectiveData(
            chief_complaint="Demam 3 hari",
            history_of_present_illness="Demam tinggi naik turun, nyeri otot",
            pain_scale=4,
        ),
        objective=ObjectiveData(),
        assessment=AssessmentData(
            primary_diagnosis={"icd10": "A90", "name": "Demam Berdarah Dengue"},
            triage_urgency="yellow",
            is_emergency=False,
            clinical_summary="Dugaan DBD, perlu pemeriksaan trombosit.",
        ),
        plan=PlanData(doctor_instructions="Minum cukup dan kontrol ke dokter besok."),
        integrity_hash_sha256="hash",
        verification_url="",
        legal_disclaimer="",
    )
    base.update(overrides)
    return SoapMedicalRecord(**base)


def test_context_summarises_clinical_sections_without_patient_identity():
    ctx = build_soap_chat_context(_record())

    assert ctx.module_id == "rec-1"
    assert ctx.module_title == "Rekam SOAP RM-20260115-ABC123"
    assert ctx.context_type == "soap"
    assert ctx.risk_level == "yellow"
    assert ctx.known_pain_scale == 4
    assert "Keluhan utama: Demam 3 hari" in ctx.summary_highlight
    assert "Diagnosis utama: Demam Berdarah Dengue" in ctx.summary_highlight
    assert "Instruksi dokter: Minum cukup" in ctx.summary_highlight
    assert "Budi Santoso" not in ctx.summary_highlight
    assert ctx.red_flags == []


def test_emergency_record_adds_red_flag_and_long_summary_is_clipped():
    long_text = "x" * 13000
    record = _record(
        subjective=SubjectiveData(chief_complaint="Sesak", history_of_present_illness=long_text),
        assessment=AssessmentData(
            primary_diagnosis={"name": "Asma"},
            triage_urgency="red",
            is_emergency=True,
        ),
    )
    ctx = build_soap_chat_context(record)

    assert ctx.red_flags == ["Keadaan darurat tercatat pada rekam"]
    assert len(ctx.summary_highlight) <= 12000
    assert ctx.summary_highlight.endswith("…")


class _FakeSoapRepo:
    def __init__(self, record):
        self._record = record

    async def get_soap_record(self, record_id):
        return self._record if self._record and record_id == self._record.id else None


@pytest.mark.asyncio
async def test_resolver_rejects_missing_record():
    resolver = ResolveSoapChatContextUseCase(_FakeSoapRepo(None))
    with pytest.raises(ValueError):
        await resolver.execute("user-1", "missing")


@pytest.mark.asyncio
async def test_resolver_rejects_record_owned_by_another_user():
    resolver = ResolveSoapChatContextUseCase(_FakeSoapRepo(_record(user_id="user-2")))
    with pytest.raises(PermissionError):
        await resolver.execute("user-1", "rec-1")


@pytest.mark.asyncio
async def test_resolver_returns_context_for_owner():
    resolver = ResolveSoapChatContextUseCase(_FakeSoapRepo(_record()))
    ctx = await resolver.execute("user-1", "rec-1")
    assert ctx.module_id == "rec-1"


class _FakeTriage:
    async def execute(self, inp):
        return TriageEvaluationOutput(
            chief_complaint=inp.chief_complaint,
            urgency=TriageUrgency.YELLOW,
            is_emergency=False,
            emergency_instruction=None,
            cited_guidelines=[],
            recommended_action="Evaluasi dokter.",
            session_id="sess-1",
        )


class _FakeKnowledge:
    async def get_consultation_messages(self, consultation_id):
        return []

    async def save_chat_message(self, **kwargs):
        return None

    async def match_guidelines(self, query_embedding, match_threshold=0.65, match_count=4):
        return []


class _FakeAI:
    def __init__(self):
        self.last_screening_context = None

    def generate_embedding(self, text):
        return [0.1] * 768

    def generate_clinical_response(self, user_message, context_chunks, history=None, screening_context=None):
        self.last_screening_context = screening_context
        return "Pantau kondisi Anda."

    def generate_lab_interpretation(self, abnormal_items, context_chunks=None):
        return ""


class _CountingResolver:
    def __init__(self, inner):
        self.inner = inner
        self.calls = 0

    async def execute(self, user_id, record_id):
        self.calls += 1
        return await self.inner.execute(user_id, record_id)


@pytest.mark.asyncio
async def test_chat_loads_full_record_context_from_id_when_no_summary_is_sent():
    ai = _FakeAI()
    resolver = _CountingResolver(ResolveSoapChatContextUseCase(_FakeSoapRepo(_record())))
    use_case = ConductClinicalChatUseCase(
        _FakeTriage(), _FakeKnowledge(), object(), ai, soap_context_resolver=resolver
    )

    await use_case.execute(
        ClinicalChatInput(user_id="user-1", message="Demam saya belum turun", soap_record_id="rec-1")
    )

    assert resolver.calls == 1
    assert ai.last_screening_context is not None
    assert ai.last_screening_context["module_id"] == "rec-1"
    assert "Diagnosis utama: Demam Berdarah Dengue" in ai.last_screening_context["summary_highlight"]


@pytest.mark.asyncio
async def test_chat_merges_soap_record_into_existing_screening_context():
    from app.application.dtos.chat_dtos import ScreeningContextDTO

    ai = _FakeAI()
    resolver = _CountingResolver(ResolveSoapChatContextUseCase(_FakeSoapRepo(_record())))
    use_case = ConductClinicalChatUseCase(
        _FakeTriage(), _FakeKnowledge(), object(), ai, soap_context_resolver=resolver
    )
    journey = ScreeningContextDTO(
        module_id="dengue", module_title="Skrining DBD", summary_highlight="Demam 2 hari"
    )

    await use_case.execute(
        ClinicalChatInput(
            user_id="user-1",
            message="Demam saya belum turun",
            screening_context=journey,
            soap_record_id="rec-1",
        )
    )

    assert resolver.calls == 1
    merged = ai.last_screening_context
    assert merged["module_id"] == "dengue"
    assert merged["summary_highlight"].startswith("Demam 2 hari")
    assert "Rekam SOAP" in merged["summary_highlight"]
    assert "Diagnosis utama: Demam Berdarah Dengue" in merged["summary_highlight"]


def test_merge_keeps_journey_identity_and_unions_red_flags():
    from app.application.dtos.chat_dtos import ScreeningContextDTO
    from app.application.use_cases.soap_chat_context import merge_soap_into_context

    base = ScreeningContextDTO(module_id="dengue", module_title="Skrining", red_flags=["A"])
    soap = build_soap_chat_context(_record(assessment=AssessmentData(
        primary_diagnosis={"name": "Asma"}, is_emergency=True, triage_urgency="red")))
    merged = merge_soap_into_context(base, soap)

    assert merged.module_id == "dengue"
    assert merged.context_type == "screening"
    assert merged.red_flags == ["A", "Keadaan darurat tercatat pada rekam"]
