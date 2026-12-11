"""Recording fakes for characterizing ConductClinicalChatUseCase.execute_stream.

Every collaborator appends to one shared ``calls`` list, so a scenario captures the
exact order of triage, crisis screening, knowledge-repo, AI and persistence calls.
"""

import asyncio
import logging
import sys
from contextlib import ExitStack
from dataclasses import dataclass, field
from typing import List
from unittest.mock import patch

from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.dtos.triage_dtos import TriageEvaluationOutput
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.domain.entities.medical_knowledge import ClinicalChatMessage, MedicalKnowledgeChunk
from app.domain.entities.triage import TriageUrgency
from app.domain.services import crisis_detector


def chunk(identifier: str, title: str, url: str) -> MedicalKnowledgeChunk:
    return MedicalKnowledgeChunk(
        id=identifier, disease_name="Topik " + identifier, icd_10_code="A00",
        topic_category="umum", content_chunk="Konten " + identifier, source_title=title,
        source_chapter="Bab " + identifier, page_number=len(identifier) + 10,
        source_url=url, similarity=0.9,
    )


def triage_output(urgency=TriageUrgency.YELLOW, is_emergency=False, session_id="sess-new",
                  instruction=None, action="Periksa ke Puskesmas bila menetap."):
    return TriageEvaluationOutput(
        chief_complaint="(fake)", urgency=urgency, is_emergency=is_emergency,
        emergency_instruction=instruction, cited_guidelines=[],
        recommended_action=action, session_id=session_id,
    )


@dataclass
class Scenario:
    inp: ClinicalChatInput
    triage: TriageEvaluationOutput = field(default_factory=triage_output)
    history: List[ClinicalChatMessage] = field(default_factory=list)
    history_error: bool = False
    save_errors: bool = False
    embedding_error: bool = False
    match_results: List[List[MedicalKnowledgeChunk]] = field(default_factory=list)
    # Each item is either a reply string or an Exception instance to raise.
    ai_replies: List[object] = field(default_factory=list)
    ai_signature: str = "full"  # "full" | "var_kw" | "legacy"


class _Recorder:
    def __init__(self, scenario: Scenario):
        self.scenario = scenario
        self.calls: List[tuple] = []
        self._matches = list(scenario.match_results)
        self._replies = list(scenario.ai_replies)


class FakeTriageUseCase:
    def __init__(self, rec: _Recorder):
        self._rec = rec

    async def execute(self, triage_input):
        self._rec.calls.append(("triage.execute", triage_input))
        return self._rec.scenario.triage


class FakeKnowledgeRepo:
    def __init__(self, rec: _Recorder):
        self._rec = rec

    async def get_consultation_messages(self, consultation_id):
        self._rec.calls.append(("knowledge.get_consultation_messages", consultation_id))
        if self._rec.scenario.history_error:
            raise ConnectionError("history down")
        return list(self._rec.scenario.history)

    async def save_chat_message(self, **kwargs):
        self._rec.calls.append(("knowledge.save_chat_message", kwargs))
        if self._rec.scenario.save_errors:
            raise ConnectionError("save down")

    async def match_guidelines(self, query_embedding, match_threshold, match_count):
        self._rec.calls.append(
            ("knowledge.match_guidelines", list(query_embedding), match_threshold, match_count)
        )
        return self._rec._matches.pop(0) if self._rec._matches else []


def _make_ai(rec: _Recorder):
    def generate_embedding(self, text):
        rec.calls.append(("ai.generate_embedding", text))
        if rec.scenario.embedding_error:
            raise TimeoutError("embedding down")
        return [0.25, 0.5]

    def _respond(kwargs):
        recorded = dict(kwargs)
        recorded["context_chunks"] = [c.id for c in kwargs["context_chunks"]]
        rec.calls.append(("ai.generate_clinical_response", recorded))
        reply = rec._replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply

    def full(self, user_message, context_chunks, history, screening_context=None,
             clinical_context=None):
        return _respond(dict(user_message=user_message, context_chunks=context_chunks,
                             history=history, screening_context=screening_context,
                             clinical_context=clinical_context))

    def var_kw(self, **kwargs):
        return _respond(kwargs)

    def legacy(self, user_message, context_chunks, history):
        return _respond(dict(user_message=user_message, context_chunks=context_chunks,
                             history=history))

    responders = {"full": full, "var_kw": var_kw, "legacy": legacy}
    cls = type("FakeAI", (), {
        "generate_embedding": generate_embedding,
        "generate_clinical_response": responders[rec.scenario.ai_signature],
    })
    return cls()


class _LogCapture(logging.Handler):
    def __init__(self):
        super().__init__(level=logging.DEBUG)
        self.records: List[tuple] = []

    def emit(self, record):
        self.records.append((record.name, record.levelname, record.getMessage()))


def _patch_crisis_detector(stack: ExitStack, calls: List[tuple]) -> None:
    """Spy on detect_self_harm_crisis in every use-case module that imported it."""
    original = crisis_detector.detect_self_harm_crisis

    def spy(message):
        calls.append(("crisis.detect", message))
        return original(message)

    for name, module in list(sys.modules.items()):
        if name.startswith("app.application.use_cases") and \
                getattr(module, "detect_self_harm_crisis", None) is original:
            stack.enter_context(patch.object(module, "detect_self_harm_crisis", spy))


@dataclass
class RunResult:
    events: List[dict]
    calls: List[tuple]
    logs: List[tuple]


def run_stream(scenario: Scenario, entry: str = "execute_stream") -> RunResult:
    """Run one turn; entry "execute" returns [final output] instead of the event list."""
    rec = _Recorder(scenario)
    use_case = ConductClinicalChatUseCase(
        triage_use_case=FakeTriageUseCase(rec),
        knowledge_repo=FakeKnowledgeRepo(rec),
        triage_repo=object(),
        gemini_service=_make_ai(rec),
    )
    handler = _LogCapture()
    app_logger = logging.getLogger("app")
    previous_level = app_logger.level
    app_logger.addHandler(handler)
    app_logger.setLevel(logging.DEBUG)

    async def collect():
        if entry == "execute":
            return [await use_case.execute(scenario.inp)]
        return [event async for event in use_case.execute_stream(scenario.inp)]

    try:
        with ExitStack() as stack:
            _patch_crisis_detector(stack, rec.calls)
            events = asyncio.run(collect())
    finally:
        app_logger.removeHandler(handler)
        app_logger.setLevel(previous_level)
    return RunResult(events=events, calls=rec.calls, logs=handler.records)


# ---------------------------------------------------------------------------
# Scenarios. (a) normal, (b) red flag, (c) crisis, (d) RAG failure,
# (e) LLM failure -> safe fallback, (f) "dalami" mode, plus branch variants.
# ---------------------------------------------------------------------------

from app.application.dtos.chat_dtos import (  # noqa: E402
    ChatClarificationAnswer,
    JourneyScanContextDTO,
    ScreeningAnsweredFactDTO,
    ScreeningContextDTO,
)

C1 = chunk("c1", "KMK 1186/2022 Dispepsia", "https://kemkes.go.id/kmk-1186")
C2 = chunk("c2", "WHO Digestive Guide", "https://who.int/digestive")
C3 = chunk("c3", "PPK FKTP", "https://kemkes.go.id/ppk")

SCREENING = ScreeningContextDTO(
    module_id="dyspepsia", module_title="Skrining Pencernaan", risk_level="sedang", score=6,
    summary_highlight="Nyeri ulu hati berulang", known_duration_days=3,
    red_flags=["muntah darah"], triggered_rules=["r1"],
    answered_facts=[
        ScreeningAnsweredFactDTO(question_id="q_mual", answer_summary="Ya, sering", label="Mual"),
        ScreeningAnsweredFactDTO(question_id="q_bab", answer_summary="Normal"),
    ],
    scans=[
        JourneyScanContextDTO(tab="lab", label="Hasil Lab Darah", status="done", urgency="yellow"),
        JourneyScanContextDTO(tab="derma", label="Foto Kulit"),
    ],
)
EARLY_DETECTION = ScreeningContextDTO(
    module_id="skin", module_title="Deteksi Dini Kulit", context_type="early_detection",
    recommended_scan_tab="derma",
)
MIXED_LAB = ScreeningContextDTO(
    module_id="anemia", module_title="Skrining Anemia", risk_level="rendah",
    context_type="mixed", recommended_scan_tab="lab",
)
PREVIOUS_AI = "Mual dapat disebabkan oleh gangguan lambung. Minum air sedikit demi sedikit."
HISTORY = [
    ClinicalChatMessage(consultation_id="consult-1", sender="user", message_text="Saya mual sejak kemarin"),
    ClinicalChatMessage(consultation_id="consult-1", sender="ai", message_text=PREVIOUS_AI),
    ClinicalChatMessage(consultation_id="consult-1", sender="user",
                        message_text="Saya ingin mendalami penyebab keluhan ini"),
]
NORMAL_REPLY = (
    "Kembung setelah makan sering terkait dispepsia [R2] dan pola makan [R1]. "
    "Lihat [panduan](https://evil.example/x) atau https://kemkes.go.id/a [R7].\n"
    "[FOLLOW_UP_JSON]\n```json\n"
    '[{"id":"preg","question":"Apakah Anda sedang hamil?","options":["Tidak","Ya",3,""],'
    '"allow_custom":false},'
    '{"question":"Apa saja keluhan lain?","options":["Demam","Diare","Pusing","Lemas","Batuk"],'
    '"input_type":"MULTI"},'
    '{"id":"noq","question":"  "}, "teks", '
    '{"id":"dur","question":"Sudah berapa lama keluhan ini?","input_type":"weird"}]\n'
    "```\n[/FOLLOW_UP_JSON]"
)
STRUCTURED_REPLY = (
    '```json\n{"answer_markdown": "Batuk pilek umumnya karena virus [R1].", '
    '"missing_info": [{"id":"fever","question":"Apakah Anda demam?","options":["Ya","Tidak"]}]}\n```'
)
SIMILAR_TO_PREVIOUS = PREVIOUS_AI + " [R1]"


def _inp(message, **kwargs):
    return ClinicalChatInput(user_id="patient-1", message=message, **kwargs)


SCENARIOS = {
    "a_normal_turn": Scenario(
        inp=_inp("Perut saya kembung dan mual setelah makan", consultation_id="consult-1",
                 screening_context=SCREENING,
                 clarification_answers=[ChatClarificationAnswer(
                     question_id="meds", answer="Tidak ada", question="Apakah Anda minum obat?")]),
        triage=triage_output(session_id="consult-1"), history=HISTORY,
        match_results=[[C1, C2, C3]], ai_replies=[NORMAL_REPLY],
    ),
    "a_new_session_structured_reply": Scenario(
        inp=_inp("Batuk dan pilek sejak dua hari"),
        triage=triage_output(urgency=TriageUrgency.GREEN, session_id="sess-new"),
        match_results=[[], [C1]], ai_replies=[STRUCTURED_REPLY], ai_signature="var_kw",
    ),
    "a_unparseable_json_reply": Scenario(
        inp=_inp("Mata merah dan berair"), triage=triage_output(session_id=None),
        match_results=[[C1]], ai_replies=["{bukan json valid [R1]}"],
    ),
    "a_follow_up_block_invalid_json": Scenario(
        inp=_inp("Nyeri sendi lutut"), triage=triage_output(session_id=None),
        match_results=[[C1, C2]],
        ai_replies=["Kompres hangat [R2].\n[follow_up_json] {oops [/FOLLOW_UP_JSON]"],
    ),
    "a_structured_reply_questions_not_list": Scenario(
        inp=_inp("Gusi berdarah"), triage=triage_output(session_id=None),
        match_results=[[C1]],
        ai_replies=['{"reply": "Jaga kebersihan mulut [R1].", "follow_up_questions": {"id": "x"}}'],
    ),
    "a_more_than_four_questions": Scenario(
        inp=_inp("Sariawan", duration_days=1, pain_scale=2), triage=triage_output(session_id=None),
        match_results=[[C1]],
        ai_replies=["Berkumur air garam [R1].\n[FOLLOW_UP_JSON]["
                    + ",".join('{"id":"q%d","question":"Pertanyaan unik nomor %d?"}' % (i, i)
                               for i in range(1, 7))
                    + "][/FOLLOW_UP_JSON]"],
    ),
    "b_red_flag_emergency": Scenario(
        inp=_inp("Nyeri dada hebat menjalar ke lengan kiri", consultation_id="consult-9",
                 pain_scale=9),
        triage=triage_output(urgency=TriageUrgency.RED, is_emergency=True, session_id="consult-9",
                             instruction="Segera hubungi 119.", action="Menuju IGD terdekat."),
    ),
    "b_red_flag_save_failure": Scenario(
        inp=_inp("Sesak napas berat dan bibir membiru", duration_days=1),
        triage=triage_output(urgency=TriageUrgency.RED, is_emergency=True, session_id="sess-rf",
                             instruction="Panggil ambulans 119.", action="Posisikan duduk."),
        save_errors=True,
    ),
    "c_crisis": Scenario(
        inp=_inp("Aku ingin bunuh diri malam ini", consultation_id="consult-c"),
        triage=triage_output(urgency=TriageUrgency.UNKNOWN, session_id="consult-c"),
    ),
    "c_crisis_save_failure_deepen": Scenario(
        inp=_inp("I want to die, dalami analisis", mode="deepen", deepen_round=3),
        triage=triage_output(urgency=TriageUrgency.RED, is_emergency=True, session_id="sess-c",
                             instruction="X", action="Y"),
        save_errors=True,
    ),
    "d_rag_failure_blank_reply": Scenario(
        inp=_inp("Muncul bercak gatal di lengan", screening_context=EARLY_DETECTION),
        triage=triage_output(session_id=None), embedding_error=True, ai_replies=[""],
    ),
    "d_rag_failure_legacy_ai": Scenario(
        inp=_inp("Demam sore hari dan lidah kotor", screening_context=SCREENING),
        triage=triage_output(session_id="sess-r"), embedding_error=True,
        ai_replies=["Pantau suhu tubuh [R1] lihat https://x.example/y"], ai_signature="legacy",
    ),
    "d_no_chunks_blank_reply_unknown": Scenario(
        inp=_inp("Badan terasa tidak enak", duration_days=2, pain_scale=4,
                 screening_context=MIXED_LAB),
        triage=triage_output(urgency=TriageUrgency.UNKNOWN, session_id="sess-u"),
        match_results=[[], []], ai_replies=["   "],
    ),
    "e_llm_failure_fallback": Scenario(
        inp=_inp("Kepala pusing dan mual", consultation_id="consult-l"),
        triage=triage_output(urgency=TriageUrgency.GREEN, session_id="consult-l"),
        history_error=True, save_errors=True, match_results=[[C1]],
        ai_replies=[RuntimeError("quota")],
    ),
    "f_deepen_mode_novelty_retry": Scenario(
        inp=_inp("Saya ingin mendalami penyebab keluhan ini", consultation_id="consult-1",
                 mode="deepen", deepen_round=2),
        triage=triage_output(session_id="consult-1"), history=HISTORY, match_results=[[C1]],
        ai_replies=[SIMILAR_TO_PREVIOUS, "Diferensial baru: dispepsia fungsional [R1]."],
    ),
    "f_deepen_message_retry_fails": Scenario(
        inp=_inp("Dalami analisis keluhan ini", consultation_id="consult-1"),
        triage=triage_output(session_id="consult-1"), history=HISTORY, match_results=[[C1]],
        ai_replies=[SIMILAR_TO_PREVIOUS, RuntimeError("busy")],
    ),
    "f_deepen_retry_blank_keeps_first": Scenario(
        inp=_inp("dalami analisis lagi", consultation_id="consult-1", mode="deepen"),
        triage=triage_output(session_id="consult-1"), history=HISTORY, match_results=[[C1]],
        ai_replies=[SIMILAR_TO_PREVIOUS, "  "],
    ),
}
