"""Tombol konsultasi dari hasil: klien mengirim ID, server memuat seluruh hasil milik pasien ke konteks AI."""

import pytest
from pydantic import ValidationError

from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.dtos.triage_dtos import TriageEvaluationOutput
from app.application.use_cases.collect_soap_evidence import CollectSoapEvidenceUseCase
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.application.use_cases.result_chat_context import ResolveResultChatContextUseCase, ResultChatSources
from app.domain.entities.triage import TriageUrgency
from app.presentation.api.v1.schemas.chat_schemas import ChatRequest

OWNER = "user-1"


class _Repo:
    def __init__(self, owner_of_lab: str = OWNER):
        self.owner_of_lab = owner_of_lab

    async def get_patient_profile(self, user_id):
        return {}

    async def get_screening_record_by_id(self, user_id, record_id):
        if record_id != "scr-1":
            return None
        return {
            "id": "scr-1", "user_id": OWNER, "created_at": "2026-12-23T01:00:00+00:00",
            "module_title": "Deteksi Risiko Diabetes", "risk_level": "high", "score": 14,
            "summary": "Perlu cek GDP dan HbA1c.",
            "answers": {"polyuria": "Ya, sering buang air kecil malam", "family_history": "Ayah diabetes"},
            "triggered_rules": ["Poliuria + riwayat keluarga"], "red_flags": ["Penurunan berat badan cepat"],
        }

    async def get_patient_lab_records(self, user_id, consultation_id=None, record_ids=None):
        return [
            {"id": rid, "user_id": self.owner_of_lab, "created_at": "2026-12-23T02:00:00+00:00",
             "test_name": "HbA1c", "loinc_code": "4548-4", "value": 7.9, "unit": "%",
             "status": "high", "ref_range": "4.0-5.6"}
            for rid in record_ids or []
        ]

    async def get_measurements_by_ids(self, user_id, record_ids):
        return [
            {"id": rid, "user_id": OWNER, "measured_at": "2026-12-23T03:00:00+00:00",
             "instrument_id": "heart_rate", "quality_status": "good", "result": {"bpm": 112, "category": "tinggi"}}
            for rid in record_ids
        ]


def _resolver(repo=None):
    return ResolveResultChatContextUseCase(CollectSoapEvidenceUseCase(repo or _Repo()))


@pytest.mark.asyncio
async def test_full_screening_lab_and_measurement_reach_the_context():
    ctx = await _resolver().execute(
        OWNER,
        ResultChatSources(screening_record_id="scr-1", lab_record_ids=["lab-1"], measurement_record_ids=["m-1"]),
    )

    text = ctx.summary_highlight
    # Seluruh jawaban skrining, bukan ringkasan 280 karakter.
    assert "Ya, sering buang air kecil malam" in text and "Ayah diabetes" in text
    assert "HbA1c" in text and "7.9" in text and "4.0-5.6" in text
    assert "bpm: 112" in text
    assert ctx.risk_level == "high" and ctx.score == 14
    assert "Penurunan berat badan cepat" in ctx.red_flags
    assert ctx.context_type == "mixed"


@pytest.mark.asyncio
async def test_record_of_another_account_is_rejected():
    with pytest.raises(PermissionError):
        await _resolver(_Repo(owner_of_lab="orang-lain")).execute(OWNER, ResultChatSources(lab_record_ids=["lab-x"]))


@pytest.mark.asyncio
async def test_empty_sources_load_nothing():
    assert await _resolver().execute(OWNER, ResultChatSources()) is None


class _Triage:
    async def execute(self, inp):
        return TriageEvaluationOutput(
            chief_complaint=inp.chief_complaint, urgency=TriageUrgency.YELLOW, is_emergency=False,
            emergency_instruction=None, cited_guidelines=[], recommended_action="Evaluasi.", session_id="s",
        )


class _Knowledge:
    async def get_consultation_messages(self, consultation_id):
        return []

    async def save_chat_message(self, **kwargs):
        return None

    async def match_guidelines(self, query_embedding, match_threshold=0.65, match_count=4):
        return []


class _AI:
    def __init__(self):
        self.last_screening_context = None

    def generate_embedding(self, text):
        return [0.1] * 768

    def generate_clinical_response(self, user_message, context_chunks, history=None, screening_context=None):
        self.last_screening_context = screening_context
        return "Pantau kondisi Anda."

    def generate_lab_interpretation(self, abnormal_items, context_chunks=None):
        return ""


def _chat(ai):
    return ConductClinicalChatUseCase(_Triage(), _Knowledge(), object(), ai, result_context_resolver=_resolver())


@pytest.mark.asyncio
async def test_chat_reads_the_whole_result_opened_from_the_result_page():
    ai = _AI()
    await _chat(ai).execute(ClinicalChatInput(
        user_id=OWNER, message="Tolong jelaskan hasil saya",
        result_sources=ResultChatSources(screening_record_id="scr-1"),
    ))
    assert "Ayah diabetes" in ai.last_screening_context["summary_highlight"]


@pytest.mark.asyncio
async def test_deleted_result_does_not_break_the_chat():
    ai = _AI()
    await _chat(ai).execute(ClinicalChatInput(
        user_id=OWNER, message="Halo", result_sources=ResultChatSources(screening_record_id="sudah-dihapus"),
    ))
    assert ai.last_screening_context is None


def test_request_schema_bounds_result_ids():
    req = ChatRequest(message="Halo", result_sources={"lab_record_ids": ["a", "a", " b "]})
    assert req.result_sources.to_dto().lab_record_ids == ["a", "b"]
    with pytest.raises(ValidationError):
        ChatRequest(message="Halo", result_sources={"lab_record_ids": [str(i) for i in range(11)]})
    with pytest.raises(ValidationError):
        ChatRequest(message="Halo", result_sources={"skin_record_ids": ["x" * 65]})
