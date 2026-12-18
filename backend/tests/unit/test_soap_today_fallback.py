"""Chat tanpa id SOAP membaca rekam hari ini (WIB); rekam hari lain tidak ikut."""

from datetime import datetime
from zoneinfo import ZoneInfo

import pytest

from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.dtos.triage_dtos import TriageEvaluationOutput
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.application.use_cases.soap_chat_context import ResolveSoapChatContextUseCase
from app.application.use_cases.soap_chat_context.today_record import pick_today_record
from app.domain.entities.soap_record import AssessmentData, ObjectiveData, PlanData, SoapMedicalRecord, SubjectiveData
from app.domain.entities.triage import TriageUrgency

WIB = ZoneInfo("Asia/Jakarta")
NOW = datetime(2026, 12, 18, 10, 0, tzinfo=WIB)


def _record(record_id: str, created_at: str) -> SoapMedicalRecord:
    return SoapMedicalRecord(
        id=record_id, record_number=f"RM-{record_id}", user_id="user-1", consultation_id=None,
        patient_name="-", patient_nik_masked="-", patient_age=30, patient_gender="L",
        created_at=created_at,
        subjective=SubjectiveData(chief_complaint=f"Keluhan {record_id}", history_of_present_illness=""),
        objective=ObjectiveData(), assessment=AssessmentData(primary_diagnosis={"name": "Belum dinilai"}), plan=PlanData(),
        integrity_hash_sha256="h", verification_url="", legal_disclaimer="",
    )


def test_picks_latest_record_of_the_local_day():
    early = _record("pagi", "2026-12-18T01:00:00+00:00")   # 08:00 WIB, hari ini
    latest = _record("siang", "2026-12-18T04:30:00+00:00")  # 11:30 WIB, hari ini
    yesterday = _record("kemarin", "2026-12-17T10:00:00+00:00")

    picked = pick_today_record([early, yesterday, latest], NOW)

    assert picked.id == "siang"


def test_utc_timestamp_just_after_midnight_wib_belongs_to_the_next_day():
    # 2026-12-17 17:30 UTC == 2026-12-18 00:30 WIB
    late_night = _record("tengah-malam", "2026-12-17T17:30:00+00:00")

    assert pick_today_record([late_night], NOW) is late_night


def test_returns_none_when_no_record_exists_today():
    assert pick_today_record([_record("kemarin", "2026-12-17T10:00:00+00:00")], NOW) is None


class _Repo:
    def __init__(self, records):
        self._records = records

    async def list_soap_records(self, user_id, limit=50):
        return self._records

    async def get_soap_record(self, record_id):
        return next((r for r in self._records if r.id == record_id), None)


@pytest.mark.asyncio
async def test_resolver_returns_today_context_or_none():
    today = _record("hari-ini", "2026-12-18T02:00:00+00:00")
    resolver = ResolveSoapChatContextUseCase(_Repo([today]))

    ctx = await resolver.execute_today("user-1", now=NOW)
    assert ctx.module_id == "hari-ini"

    empty = ResolveSoapChatContextUseCase(_Repo([]))
    assert await empty.execute_today("user-1", now=NOW) is None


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


def _use_case(records, ai):
    resolver = ResolveSoapChatContextUseCase(_Repo(records))
    return ConductClinicalChatUseCase(_Triage(), _Knowledge(), object(), ai, soap_context_resolver=resolver)


@pytest.mark.asyncio
async def test_chat_without_id_carries_todays_soap_into_the_prompt():
    ai = _AI()
    use_case = _use_case([_record("hari-ini", datetime.now(WIB).replace(microsecond=0).isoformat())], ai)

    await use_case.execute(ClinicalChatInput(user_id="user-1", message="Kepala saya pusing"))

    assert ai.last_screening_context is not None
    assert ai.last_screening_context["module_id"] == "hari-ini"


@pytest.mark.asyncio
async def test_chat_without_id_and_no_record_today_runs_without_soap_context():
    ai = _AI()
    use_case = _use_case([_record("lama", "2020-01-01T00:00:00+00:00")], ai)

    await use_case.execute(ClinicalChatInput(user_id="user-1", message="Kepala saya pusing"))

    assert ai.last_screening_context is None
