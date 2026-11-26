import pytest

from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.dtos.triage_dtos import TriageEvaluationOutput
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.domain.entities.medical_knowledge import ClinicalChatMessage
from app.domain.entities.triage import TriageUrgency
from app.infrastructure.ai.gemini_clinical_service import CLINICAL_SYSTEM_PROMPT


class _FakeTriageUseCase:
    def __init__(self, urgency=TriageUrgency.UNKNOWN):
        self.last_input = None
        self.urgency = urgency

    async def execute(self, inp):
        self.last_input = inp
        return TriageEvaluationOutput(
            chief_complaint=inp.chief_complaint,
            urgency=self.urgency,
            is_emergency=False,
            emergency_instruction=None,
            cited_guidelines=[],
            recommended_action="Lengkapi data gejala untuk triase.",
            session_id="sess-active-1",
        )


class _EmptyKnowledgeRepo:
    def __init__(self, history_messages=None):
        self.history_messages = history_messages or []

    async def get_consultation_messages(self, consultation_id):
        return self.history_messages

    async def save_chat_message(self, **kwargs):
        return None

    async def match_guidelines(self, query_embedding, match_threshold=0.65, match_count=4):
        return []


class _FakeTriageRepo:
    pass


class _InvestigativeAIService:
    def __init__(self, reply_text=None, fail=False):
        self.last_embedding_text = None
        self.called_generate = False
        self.fail = fail
        self.reply_text = reply_text or (
            "Untuk membantu menganalisis keluhan Anda lebih akurat, saya perlu beberapa info singkat.\n"
            "[FOLLOW_UP_JSON]\n"
            '[{"id":"gejala_utama","question":"Keluhan utama apa yang paling mengganggu saat ini?","options":["Demam / meriang","Batuk / pilek","Mual / nyeri perut","Pusing / lemas"],"allow_custom":true},'
            '{"id":"suhu_tubuh","question":"Apakah Anda mengalami demam saat ini?","options":["Tidak demam","Demam ringan","Demam tinggi (>= 38.5 C)"],"allow_custom":false}]\n'
            "[/FOLLOW_UP_JSON]"
        )

    def generate_embedding(self, text: str):
        self.last_embedding_text = text
        return [0.1] * 768

    def generate_clinical_response(
        self, user_message, context_chunks, history=None, screening_context=None
    ):
        self.called_generate = True
        if self.fail:
            raise RuntimeError("AI offline")
        return self.reply_text

    def generate_lab_interpretation(self, abnormal_items, context_chunks=None):
        return ""


@pytest.mark.asyncio
async def test_deepen_turn_enriches_rag_and_triage_with_patient_history():
    history = [
        ClinicalChatMessage(
            id="m1",
            consultation_id="sess-active-1",
            sender="user",
            message_text="Saya demam tinggi dan muncul bintik merah di lengan",
        )
    ]
    triage = _FakeTriageUseCase(urgency=TriageUrgency.YELLOW)
    ai = _InvestigativeAIService()
    use_case = ConductClinicalChatUseCase(
        triage, _EmptyKnowledgeRepo(history_messages=history), _FakeTriageRepo(), ai
    )

    await use_case.execute(
        ClinicalChatInput(
            user_id="user-1",
            consultation_id="sess-active-1",
            message="Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda bahaya yang perlu saya waspadai.",
        )
    )

    assert "bintik merah" in ai.last_embedding_text.lower()
    assert "bintik merah" in triage.last_input.chief_complaint.lower()


@pytest.mark.asyncio
async def test_empty_rag_still_calls_ai_for_clickable_clarification_questions():
    triage = _FakeTriageUseCase(urgency=TriageUrgency.UNKNOWN)
    ai = _InvestigativeAIService()
    use_case = ConductClinicalChatUseCase(triage, _EmptyKnowledgeRepo(), _FakeTriageRepo(), ai)

    out = await use_case.execute(
        ClinicalChatInput(
            user_id="user-1",
            message="Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, dan tanda bahaya yang perlu saya waspadai.",
        )
    )

    assert ai.called_generate is True
    assert "Rujukan klinis yang telah disetujui belum tersedia" not in out.reply
    assert any(q.id == "gejala_utama" for q in out.follow_up_questions)
    assert len(out.follow_up_questions) >= 2


@pytest.mark.asyncio
async def test_offline_fallback_with_unknown_triage_still_provides_clickable_questions():
    triage = _FakeTriageUseCase(urgency=TriageUrgency.UNKNOWN)
    ai = _InvestigativeAIService(fail=True)
    use_case = ConductClinicalChatUseCase(triage, _EmptyKnowledgeRepo(), _FakeTriageRepo(), ai)

    out = await use_case.execute(
        ClinicalChatInput(
            user_id="user-1",
            message="Saya merasa kurang enak badan",
            duration_days=1,
            pain_scale=2,
        )
    )

    assert len(out.follow_up_questions) >= 1
    assert any(len(q.options) >= 2 for q in out.follow_up_questions)


def test_clinical_system_prompt_enforces_active_investigative_orientation():
    lower = CLINICAL_SYSTEM_PROMPT.lower()
    assert "aktif" in lower
    assert "follow_up_json" in lower
    assert "dalami" in lower or "belum lengkap" in lower
