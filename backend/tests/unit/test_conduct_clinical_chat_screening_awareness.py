import pytest

from app.application.dtos.chat_dtos import (
    ClinicalChatInput,
    ScreeningAnsweredFactDTO,
    ScreeningContextDTO,
)
from app.application.dtos.triage_dtos import TriageEvaluationOutput
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from app.domain.entities.triage import TriageUrgency


class _FakeTriageUseCase:
    def __init__(self):
        self.last_input = None

    async def execute(self, inp):
        self.last_input = inp
        return TriageEvaluationOutput(
            chief_complaint=inp.chief_complaint,
            urgency=TriageUrgency.YELLOW,
            is_emergency=False,
            emergency_instruction=None,
            cited_guidelines=[],
            recommended_action="Evaluasi dokter bila keluhan berlanjut.",
            session_id="sess-1",
        )


class _FakeKnowledgeRepo:
    async def get_consultation_messages(self, consultation_id):
        return []

    async def save_chat_message(self, **kwargs):
        return None

    async def match_guidelines(self, query_embedding, match_threshold=0.65, match_count=4):
        return [
            MedicalKnowledgeChunk(
                id="chunk-1",
                disease_name="Demam Berdarah Dengue",
                icd_10_code="A90",
                topic_category="infeksi",
                source_title="KMK No. HK.01.07/MENKES/1186/2022",
                source_chapter="Bab Infeksi",
                page_number=42,
                source_url="https://kemkes.go.id/kmk-1186",
                content_chunk="Pantau tanda bahaya demam berdarah dan hidrasi.",
                similarity=0.9,
            )
        ]


class _FakeTriageRepo:
    pass


class _FakeAIService:
    def __init__(self, reply_text="Pantau hidrasi Anda [R1]."):
        self.last_embedding_text = None
        self.last_screening_context = None
        self.reply_text = reply_text

    def generate_embedding(self, text: str):
        self.last_embedding_text = text
        return [0.1] * 768

    def generate_clinical_response(self, user_message, context_chunks, history=None, screening_context=None):
        self.last_screening_context = screening_context
        return self.reply_text

    def generate_lab_interpretation(self, abnormal_items, context_chunks=None):
        return ""


@pytest.mark.asyncio
async def test_skips_duration_followup_when_screening_context_has_known_duration():
    triage = _FakeTriageUseCase()
    ai = _FakeAIService()
    use_case = ConductClinicalChatUseCase(triage, _FakeKnowledgeRepo(), _FakeTriageRepo(), ai)

    ctx = ScreeningContextDTO(
        module_id="dengue",
        module_title="Skrining Demam Berdarah (DBD)",
        risk_level="medium",
        score=4,
        summary_highlight="Demam < 2 hari",
        recommended_scan_tab="lab",
        known_duration_days=1,
        answered_facts=[
            ScreeningAnsweredFactDTO(
                question_id="fever_duration",
                label="Sudah berapa hari demam?",
                answer_summary="Kurang dari 2 hari",
            )
        ],
    )
    out = await use_case.execute(
        ClinicalChatInput(
            user_id="user-1",
            message="Saya habis skrining DBD, langkah aman berikutnya apa?",
            screening_context=ctx,
        )
    )

    assert triage.last_input.duration_days == 1
    assert all(q.id != "duration_days" for q in out.follow_up_questions)
    assert all(q.id != "pain_scale" for q in out.follow_up_questions)
    assert ai.last_screening_context is not None
    assert ai.last_screening_context["module_id"] == "dengue"


@pytest.mark.asyncio
async def test_still_asks_duration_when_no_screening_context_and_no_duration_days():
    triage = _FakeTriageUseCase()
    ai = _FakeAIService()
    use_case = ConductClinicalChatUseCase(triage, _FakeKnowledgeRepo(), _FakeTriageRepo(), ai)

    out = await use_case.execute(
        ClinicalChatInput(
            user_id="user-1",
            message="Saya demam dan lemas",
        )
    )

    assert any(q.id == "duration_days" for q in out.follow_up_questions)


@pytest.mark.asyncio
async def test_does_not_repeat_duration_given_in_current_message():
    use_case = ConductClinicalChatUseCase(
        _FakeTriageUseCase(), _FakeKnowledgeRepo(), _FakeTriageRepo(), _FakeAIService()
    )
    out = await use_case.execute(
        ClinicalChatInput(user_id="user-1", message="Saya demam sejak satu hari lalu")
    )
    assert all(q.id != "duration_days" for q in out.follow_up_questions)


@pytest.mark.asyncio
async def test_enriches_rag_embedding_query_with_screening_module_title():
    triage = _FakeTriageUseCase()
    ai = _FakeAIService()
    use_case = ConductClinicalChatUseCase(triage, _FakeKnowledgeRepo(), _FakeTriageRepo(), ai)

    ctx = ScreeningContextDTO(
        module_id="diabetes",
        module_title="Skrining Risiko Diabetes Melitus",
        risk_level="high",
        score=8,
        summary_highlight="Sering haus dan buang air kecil",
    )
    await use_case.execute(
        ClinicalChatInput(
            user_id="user-1",
            message="Langkah selanjutnya apa?",
            screening_context=ctx,
        )
    )

    assert "Skrining Risiko Diabetes Melitus" in ai.last_embedding_text
    assert "Langkah selanjutnya apa?" in ai.last_embedding_text


@pytest.mark.asyncio
async def test_suggested_actions_avoid_duplicate_module_and_add_recommended_scan():
    triage = _FakeTriageUseCase()
    ai = _FakeAIService()
    use_case = ConductClinicalChatUseCase(triage, _FakeKnowledgeRepo(), _FakeTriageRepo(), ai)

    ctx = ScreeningContextDTO(
        module_id="dengue",
        module_title="Skrining Demam Berdarah (DBD)",
        risk_level="medium",
        score=4,
        summary_highlight="Demam tinggi",
        recommended_scan_tab="lab",
    )
    out = await use_case.execute(
        ClinicalChatInput(
            user_id="user-1",
            message="Saya demam tinggi dan ada bintik merah dbd",
            screening_context=ctx,
        )
    )

    action_ids = [a.id for a in out.suggested_actions]
    assert "screening_dengue" not in action_ids
    assert "scan_lab" in action_ids
    lab_action = next(a for a in out.suggested_actions if a.id == "scan_lab")
    assert lab_action.href == "/app/scan?tab=lab"
