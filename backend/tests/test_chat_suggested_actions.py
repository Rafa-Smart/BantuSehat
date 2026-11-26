import unittest

from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from app.domain.entities.triage import TriageFinding


class _FakeTriageRepo:
    async def save_triage_session(self, user_id: str, finding: TriageFinding, consultation_id=None) -> str:
        return consultation_id or "consult-123"


class _FakeKnowledgeRepo:
    async def get_consultation_messages(self, consultation_id: str):
        return []

    async def save_chat_message(self, **kwargs):
        return None

    async def match_guidelines(self, query_embedding, match_threshold: float, match_count: int):
        return [
            MedicalKnowledgeChunk(
                id="chunk-1",
                disease_name="Dispepsia",
                icd_10_code="K30",
                topic_category="digestive",
                content_chunk="Mual dan muntah akut perlu evaluasi hidrasi.",
                source_title="KMK No. 1186/2022",
                source_chapter="Dispepsia",
                page_number=12,
                source_url="https://kemkes.go.id/kmk-1186",
                similarity=0.91,
            )
        ]


class _FakeGeminiService:
    def generate_embedding(self, text: str):
        return [0.1, 0.2, 0.3]

    def generate_clinical_response(self, user_message: str, context_chunks, history):
        return (
            "Mual dan rasa pahit di mulut dapat terjadi pada gangguan lambung. Cukupi cairan sedikit demi sedikit [R1].\n"
            "[FOLLOW_UP_JSON]\n"
            '[{"id":"preg","question":"Apakah Anda sedang hamil atau mungkin hamil?","options":["Tidak","Ya / mungkin","Tidak yakin"],"allow_custom":true},'
            '{"id":"meds","question":"Apakah Anda sedang mengonsumsi obat antinyeri atau jamu?","options":["Tidak ada","Ya, obat antinyeri","Ya, herbal/jamu"],"allow_custom":true}]\n'
            "[/FOLLOW_UP_JSON]"
        )


class TestChatSuggestedActionsAndWizard(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        triage_repo = _FakeTriageRepo()
        self.use_case = ConductClinicalChatUseCase(
            triage_use_case=EvaluateTriageUseCase(triage_repo),
            knowledge_repo=_FakeKnowledgeRepo(),
            triage_repo=triage_repo,
            gemini_service=_FakeGeminiService(),
        )

    async def test_extracts_follow_up_json_and_adds_missing_duration_and_pain(self):
        out = await self.use_case.execute(
            ClinicalChatInput(
                user_id="user-1",
                message="saya mual mual dan muntah, mulut terasa pahit",
                duration_days=None,
                pain_scale=None,
            )
        )
        self.assertNotIn("Penilaian urgensi belum lengkap", out.reply)
        self.assertNotIn("[FOLLOW_UP_JSON]", out.reply)
        self.assertEqual([q.id for q in out.follow_up_questions], ["duration_days", "preg", "meds", "pain_scale"])
        self.assertEqual(out.follow_up_questions[0].options[0], "Baru hari ini (< 1 hari)")
        self.assertTrue(out.follow_up_questions[1].allow_custom)

        ids = [a.id for a in out.suggested_actions]
        self.assertEqual(ids, ["screening_dyspepsia", "deepen_symptoms", "open_radar", "open_soap"])
        self.assertEqual(out.suggested_actions[0].href, "/app/skrining?module=dyspepsia")
        self.assertEqual(out.suggested_actions[1].kind, "quick_reply")
        self.assertEqual(out.suggested_actions[3].href, "/app/catatan")

    async def test_complete_parameters_keeps_only_ai_follow_up_questions_and_intent_fork(self):
        out = await self.use_case.execute(
            ClinicalChatInput(
                user_id="user-1",
                message="mual tidak ada nyeri sejak hari ini",
                duration_days=0,
                pain_scale=0,
            )
        )
        self.assertEqual([q.id for q in out.follow_up_questions], ["preg", "meds"])
        ids = [a.id for a in out.suggested_actions]
        self.assertEqual(ids, ["screening_dyspepsia", "deepen_symptoms", "open_radar", "open_soap"])

    async def test_emergency_returns_119_and_radar_actions_without_wizard(self):
        out = await self.use_case.execute(
            ClinicalChatInput(
                user_id="user-1",
                message="nyeri dada hebat dan sesak napas berat",
            )
        )
        self.assertTrue(out.is_emergency)
        self.assertEqual(out.follow_up_questions, [])
        ids = [a.id for a in out.suggested_actions]
        self.assertEqual(ids, ["call_119", "open_radar_igd"])
        self.assertEqual(out.suggested_actions[0].kind, "emergency_call")
        self.assertEqual(out.suggested_actions[0].href, "tel:119")
