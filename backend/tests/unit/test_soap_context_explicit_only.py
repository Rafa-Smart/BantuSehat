"""Konteks SOAP di chat hanya dari pilihan pasien: tanpa id, rekam hari ini TIDAK ikut."""

from datetime import datetime
from zoneinfo import ZoneInfo

import pytest

from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.dtos.triage_dtos import TriageEvaluationOutput
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.application.use_cases.soap_chat_context import ResolveSoapChatContextUseCase
from app.domain.entities.soap_record import AssessmentData, ObjectiveData, PlanData, SoapMedicalRecord, SubjectiveData
from app.domain.entities.triage import TriageUrgency

WIB = ZoneInfo("Asia/Jakarta")


def _record(record_id: str, created_at: str) -> SoapMedicalRecord:
    return SoapMedicalRecord(
        id=record_id, record_number=f"RM-{record_id}", user_id="user-1", consultation_id=None,
        patient_name="-", patient_nik_masked="-", patient_age=30, patient_gender="L",
        created_at=created_at,
        subjective=SubjectiveData(chief_complaint=f"Keluhan {record_id}", history_of_present_illness=""),
        objective=ObjectiveData(), assessment=AssessmentData(primary_diagnosis={"name": "Belum dinilai"}), plan=PlanData(),
        integrity_hash_sha256="h", verification_url="", legal_disclaimer="",
    )


class _Repo:
    def __init__(self, records):
        self._records = records
        self.listed = False

    async def list_soap_records(self, user_id, limit=50):
        self.listed = True
        return self._records

    async def get_soap_record(self, record_id):
        return next((r for r in self._records if r.id == record_id), None)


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


def _today() -> str:
    return datetime.now(WIB).replace(microsecond=0).isoformat()


@pytest.mark.asyncio
async def test_chat_without_selection_ignores_todays_soap():
    ai, repo = _AI(), _Repo([_record("hari-ini", _today())])
    use_case = ConductClinicalChatUseCase(
        _Triage(), _Knowledge(), object(), ai, soap_context_resolver=ResolveSoapChatContextUseCase(repo),
    )

    await use_case.execute(ClinicalChatInput(user_id="user-1", message="Kepala saya pusing"))

    assert ai.last_screening_context is None
    assert repo.listed is False


@pytest.mark.asyncio
async def test_chat_with_selected_record_carries_it():
    ai = _AI()
    use_case = ConductClinicalChatUseCase(
        _Triage(), _Knowledge(), object(), ai,
        soap_context_resolver=ResolveSoapChatContextUseCase(_Repo([_record("dipilih", _today())])),
    )

    await use_case.execute(ClinicalChatInput(user_id="user-1", message="Kepala saya pusing", soap_record_id="dipilih"))

    assert ai.last_screening_context["module_id"] == "dipilih"
