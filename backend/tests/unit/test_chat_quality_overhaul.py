import json
import pytest

from app.application.dtos.chat_dtos import (
    ChatClarificationAnswer,
    ChatFollowUpQuestion,
    ClinicalChatInput,
    ScreeningAnsweredFactDTO,
    ScreeningContextDTO,
)
from app.application.dtos.triage_dtos import TriageEvaluationOutput
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.domain.entities.medical_knowledge import ClinicalChatMessage, MedicalKnowledgeChunk
from app.domain.entities.triage import TriageUrgency
from app.domain.services.clinical_context_pack import (
    detect_fact_keys,
    filter_unknown_questions,
    text_similarity,
)


class _FakeTriage:
    def __init__(self, urgency=TriageUrgency.YELLOW, is_emergency=False):
        self.urgency = urgency
        self.is_emergency = is_emergency
        self.last_input = None

    async def execute(self, inp):
        self.last_input = inp
        return TriageEvaluationOutput(
            chief_complaint=inp.chief_complaint,
            urgency=self.urgency,
            is_emergency=self.is_emergency,
            emergency_instruction="Segera hubungi 119" if self.is_emergency else None,
            cited_guidelines=[],
            recommended_action="Evaluasi dokter dalam 24 jam bila tidak membaik.",
            session_id=inp.consultation_id or "sess-overhaul-1",
        )


class _FakeKnowledgeRepo:
    def __init__(self, chunks_by_threshold=None, history=None):
        self.chunks_by_threshold = chunks_by_threshold or {}
        self.history = history or []
        self.saved = []
        self.thresholds_called = []

    async def get_consultation_messages(self, consultation_id):
        return self.history

    async def save_chat_message(self, **kwargs):
        self.saved.append(kwargs)

    async def match_guidelines(self, query_embedding, match_threshold=0.65, match_count=4):
        self.thresholds_called.append(match_threshold)
        return self.chunks_by_threshold.get(match_threshold, [])


def _sample_chunk(title="KMK 1186/2022"):
    return MedicalKnowledgeChunk(
        id="c-1",
        disease_name="Demam Berdarah Dengue",
        icd_10_code="A90",
        topic_category="infeksi",
        content_chunk="Pantau tanda bahaya DBD: nyeri perut hebat, muntah terus-menerus, perdarahan mukosa.",
        source_title=title,
        source_chapter="Bab Infeksi",
        page_number=42,
        source_url="https://kemkes.go.id/kmk-1186",
        similarity=0.72,
    )


class _ScriptedAI:
    def __init__(self, replies):
        self.replies = list(replies)
        self.calls = []
        self.embeddings = []

    def generate_embedding(self, text: str):
        self.embeddings.append(text)
        return [0.1] * 768

    def generate_clinical_response(
        self,
        user_message,
        context_chunks,
        history=None,
        screening_context=None,
        clinical_context=None,
    ):
        self.calls.append(
            {
                "user_message": user_message,
                "context_chunks": context_chunks,
                "history": history,
                "screening_context": screening_context,
                "clinical_context": clinical_context,
            }
        )
        if not self.replies:
            raise RuntimeError("No more scripted replies")
        nxt = self.replies.pop(0)
        if isinstance(nxt, Exception):
            raise nxt
        return nxt

    def generate_lab_interpretation(self, abnormal_items, context_chunks=None):
        return ""


def test_context_pack_deduplicates_known_and_similar_questions():
    known = detect_fact_keys(["Demam sudah 3 hari", "Minum paracetamol"])
    assert "duration" in known
    assert "fever" in known
    assert "medication" in known

    questions = [
        ChatFollowUpQuestion(id="duration_days", question="Sudah berapa lama keluhan ini berlangsung?", options=["1 hari"]),
        ChatFollowUpQuestion(id="meds", question="Apakah sudah minum obat sebelumnya?", options=["Ya", "Belum"]),
        ChatFollowUpQuestion(id="allergy", question="Apakah Anda memiliki riwayat alergi obat?", options=["Ya", "Tidak"]),
        ChatFollowUpQuestion(id="dup_q", question="Apakah ada bercak merah di kulit Anda?", options=["Ya", "Tidak"]),
    ]
    filtered = filter_unknown_questions(
        questions,
        known_keys=known,
        asked_keys=set(),
        known_texts=["Apakah ada bercak merah di kulit Anda saat ini?"],
    )
    assert [q.id for q in filtered] == ["allergy"]
    assert text_similarity("demam tinggi tiga hari disertai pusing", "demam tinggi tiga hari disertai pusing berat") > 0.6


@pytest.mark.asyncio
async def test_preserves_ai_reply_when_rag_chunks_exist_without_r_tag_and_does_not_fabricate_citations():
    repo = _FakeKnowledgeRepo(chunks_by_threshold={0.65: [_sample_chunk()]})
    ai = _ScriptedAI(["Istirahat cukup, minum air putih hangat, dan pantau suhu tubuh tiap 4 jam."])
    uc = ConductClinicalChatUseCase(_FakeTriage(), repo, object(), ai)

    out = await uc.execute(ClinicalChatInput(user_id="u1", message="Saya demam ringan sejak tadi pagi"))

    assert "Istirahat cukup" in out.reply
    assert "tidak menyertakan rujukan yang dapat diverifikasi" not in out.reply
    assert out.citations == []
    assert len(out.thinking_steps) >= 3
    assert all(step.status == "done" for step in out.thinking_steps)


@pytest.mark.asyncio
async def test_structured_json_response_extracts_answer_and_deduplicates_clarification_questions():
    repo = _FakeKnowledgeRepo(chunks_by_threshold={0.65: [_sample_chunk()]})
    structured_reply = json.dumps(
        {
            "answer_markdown": "Berdasarkan hasil skrining DBD Anda, demam perlu dipantau ketat [R1].\n\n**Langkah aman di rumah:**\n- Perbanyak cairan elektrolit.",
            "missing_info": [
                {
                    "id": "duration_days",
                    "question": "Sudah berapa lama demamnya?",
                    "input_type": "duration",
                    "options": ["1 hari", "2-3 hari"],
                },
                {
                    "id": "allergy",
                    "question": "Apakah Anda memiliki alergi obat tertentu?",
                    "input_type": "single",
                    "options": ["Tidak ada", "Alergi paracetamol/NSAID", "Alergi lain"],
                },
                {
                    "id": "warning_signs",
                    "question": "Apakah ada tanda berikut yang muncul?",
                    "input_type": "multi",
                    "options": ["Nyeri perut hebat", "Muntah terus-menerus", "Gusi berdarah", "Tidak ada"],
                },
            ],
        },
        ensure_ascii=False,
    )
    ai = _ScriptedAI([structured_reply])
    uc = ConductClinicalChatUseCase(_FakeTriage(), repo, object(), ai)

    ctx = ScreeningContextDTO(
        module_id="dengue",
        module_title="Skrining DBD",
        risk_level="medium",
        score=5,
        known_duration_days=2,
        answered_facts=[
            ScreeningAnsweredFactDTO(
                question_id="fever_days",
                label="Lama demam",
                answer_summary="2 hari",
            )
        ],
    )
    out = await uc.execute(
        ClinicalChatInput(
            user_id="u1",
            message="Apa yang harus saya lakukan sekarang?",
            screening_context=ctx,
            clarification_answers=[
                ChatClarificationAnswer(
                    question_id="allergy",
                    question="Apakah Anda memiliki alergi obat?",
                    answer="Tidak ada alergi obat",
                )
            ],
        )
    )

    assert "Perbanyak cairan elektrolit" in out.reply
    assert len(out.citations) == 1
    q_ids = [q.id for q in out.follow_up_questions]
    assert "duration_days" not in q_ids
    assert "allergy" not in q_ids
    assert "warning_signs" in q_ids
    ws = next(q for q in out.follow_up_questions if q.id == "warning_signs")
    assert ws.input_type == "multi"


@pytest.mark.asyncio
async def test_deepen_mode_retries_on_repetitive_answer_and_uses_relaxed_rag_threshold():
    previous_ai_reply = "Demam dan nyeri kepala Anda perlu dipantau dengan istirahat cukup serta minum air putih."
    history = [
        ClinicalChatMessage(id="m1", consultation_id="sess-1", sender="user", message_text="Saya demam dan pusing"),
        ClinicalChatMessage(id="m2", consultation_id="sess-1", sender="ai", message_text=previous_ai_reply),
    ]
    repo = _FakeKnowledgeRepo(
        chunks_by_threshold={0.65: [], 0.50: [_sample_chunk()]},
        history=history,
    )
    # First reply repeats previous answer -> should trigger novelty retry!
    ai = _ScriptedAI(
        [
            "Demam dan nyeri kepala Anda perlu dipantau dengan istirahat cukup serta minum air putih yang banyak.",
            "Analisis lanjutan: selain infeksi virus biasa, demam disertai nyeri kepala bisa berkaitan dengan DBD atau tifoid [R1].\n\n**Tanda bahaya:** nyeri perut hebat atau muntah berulang.",
        ]
    )
    uc = ConductClinicalChatUseCase(_FakeTriage(), repo, object(), ai)

    out = await uc.execute(
        ClinicalChatInput(
            user_id="u1",
            consultation_id="sess-1",
            message="Dalami analisis keluhan ini",
            mode="deepen",
            deepen_round=1,
        )
    )

    assert repo.thresholds_called == [0.65, 0.50]
    assert len(ai.calls) == 2
    assert ai.calls[0]["clinical_context"]["mode"] == "deepen"
    assert ai.calls[0]["clinical_context"]["deepen_round"] == 1
    assert ai.calls[1]["clinical_context"].get("novelty_retry") is True
    assert "Analisis lanjutan" in out.reply
    assert out.deepen_round == 1


@pytest.mark.asyncio
async def test_execute_stream_yields_progressive_thinking_steps_then_final_output():
    repo = _FakeKnowledgeRepo(chunks_by_threshold={0.65: [_sample_chunk()]})
    ai = _ScriptedAI(["Pantau kondisi Anda dengan baik [R1]."])
    uc = ConductClinicalChatUseCase(_FakeTriage(), repo, object(), ai)

    events = []
    async for ev in uc.execute_stream(
        ClinicalChatInput(user_id="u1", message="Demam 2 hari dan badan pegal")
    ):
        events.append(ev)

    step_events = [e for e in events if e["type"] == "step"]
    final_events = [e for e in events if e["type"] == "final"]
    assert len(step_events) >= 4
    assert any(e["step"].status == "active" for e in step_events)
    assert any(e["step"].status == "done" for e in step_events)
    assert len(final_events) == 1
    final_out = final_events[0]["output"]
    assert "Pantau kondisi Anda" in final_out.reply
    assert len(final_out.thinking_steps) >= 3
