import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.dtos.triage_dtos import TriageEvaluationOutput
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.domain.entities.triage import TriageUrgency
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from app.infrastructure.database.supabase_triage_repository import SupabaseTriageRepository
from app.application.dtos.triage_dtos import TriageEvaluationInput
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase


class ChatNoFakeSessionTests(unittest.IsolatedAsyncioTestCase):
    @staticmethod
    async def _inline_to_thread(function, /, *args, **kwargs):
        return function(*args, **kwargs)

    @staticmethod
    def _grounded_chat(ai_reply, chunks):
        triage = type("Triage", (), {"execute": AsyncMock(return_value=TriageEvaluationOutput(
            chief_complaint="Demam", urgency=TriageUrgency.UNKNOWN, is_emergency=False,
            emergency_instruction=None, cited_guidelines=[], recommended_action="Periksa bila memburuk",
            session_id="session-1",
        ))})()
        knowledge = type("Knowledge", (), {
            "get_consultation_messages": AsyncMock(return_value=[]),
            "save_chat_message": AsyncMock(),
            "match_guidelines": AsyncMock(return_value=chunks),
        })()
        ai = type("AI", (), {
            "generate_embedding": lambda self, text: [0.0] * 768,
            "generate_clinical_response": lambda self, **kwargs: ai_reply,
        })()
        return ConductClinicalChatUseCase(triage, knowledge, object(), ai), knowledge

    @staticmethod
    def _chunk(identifier, title):
        return MedicalKnowledgeChunk(
            id=identifier, disease_name="Topik", icd_10_code="A00",
            topic_category="umum", content_chunk="Konten rujukan", source_title=title,
            source_chapter="Bab I", page_number=1,
            source_url="https://kemkes.go.id/dokumen", similarity=0.9,
        )

    async def test_chat_does_not_claim_retrieved_sources_the_answer_did_not_cite(self):
        chunks = [self._chunk("c1", "Sumber pertama"), self._chunk("c2", "Sumber kedua")]
        use_case, knowledge = self._grounded_chat("Jawaban tanpa ID sumber.", chunks)

        with patch(
            "app.application.use_cases.clinical_chat.stage_retrieval.asyncio.to_thread",
            new=self._inline_to_thread,
        ):
            result = await use_case.execute(ClinicalChatInput(user_id="patient", message="Demam"))

        self.assertEqual(result.citations, [])
        self.assertIn("Jawaban tanpa ID sumber.", result.reply)
        assistant_record = knowledge.save_chat_message.await_args_list[-1].kwargs
        self.assertEqual(assistant_record["citation_metadata"], [])

    async def test_chat_rejects_unknown_citation_ids_and_keeps_only_referenced_sources(self):
        chunks = [self._chunk("c1", "Sumber pertama"), self._chunk("c2", "Sumber kedua")]
        use_case, _ = self._grounded_chat("Klaim [R2], tambahan [R9].", chunks)

        with patch(
            "app.application.use_cases.clinical_chat.stage_retrieval.asyncio.to_thread",
            new=self._inline_to_thread,
        ):
            result = await use_case.execute(ClinicalChatInput(user_id="patient", message="Demam"))

        self.assertEqual([citation.source_title for citation in result.citations], ["Sumber kedua"])
        self.assertIn("[R1]", result.reply)
        self.assertNotIn("[R2]", result.reply)
        self.assertNotIn("[R9]", result.reply)

    async def test_follow_up_triage_updates_existing_session_instead_of_inserting_another(self):
        consultation_id = "22222222-2222-4222-8222-222222222222"
        client = type("Client", (), {
            "get": AsyncMock(return_value=[{
                "id": consultation_id, "user_id": "patient",
                "chief_complaint": "Demam sejak pagi",
            }]),
            "patch": AsyncMock(return_value=[{"id": consultation_id}]),
            "post": AsyncMock(return_value=[]),
        })()
        repository = SupabaseTriageRepository(client)
        use_case = EvaluateTriageUseCase(repository)

        result = await use_case.execute(TriageEvaluationInput(
            user_id="patient",
            chief_complaint="Nyeri dada berat",
            duration_days=2,
            pain_scale=9,
            consultation_id=consultation_id,
        ))

        self.assertEqual(result.session_id, consultation_id)
        client.post.assert_not_awaited()
        params = client.patch.await_args.args[1]
        payload = client.patch.await_args.args[2]
        self.assertEqual(params, {
            "id": f"eq.{consultation_id}", "user_id": "eq.patient"
        })
        self.assertTrue(payload["is_emergency"])
        self.assertNotIn("chief_complaint", payload)
        self.assertEqual(payload["soap_note"]["subjective"], "Demam sejak pagi")

    async def test_chat_passes_existing_consultation_into_triage(self):
        consultation_id = "22222222-2222-4222-8222-222222222222"
        triage = type("Triage", (), {"execute": AsyncMock(return_value=TriageEvaluationOutput(
            chief_complaint="Sesak", urgency=TriageUrgency.RED, is_emergency=True,
            emergency_instruction="Hubungi 119", cited_guidelines=[], recommended_action="Darurat",
            session_id=consultation_id,
        ))})()
        knowledge = type("Knowledge", (), {
            "get_consultation_messages": AsyncMock(return_value=[]),
            "save_chat_message": AsyncMock(),
            "match_guidelines": AsyncMock(return_value=[]),
        })()
        ai = type("AI", (), {"generate_embedding": lambda self, text: [0.0] * 768})()
        use_case = ConductClinicalChatUseCase(triage, knowledge, object(), ai)

        await use_case.execute(ClinicalChatInput(
            user_id="patient", message="Demam sejak pagi", consultation_id=consultation_id
        ))

        triage.execute.assert_awaited_once()
        self.assertEqual(triage.execute.await_args.args[0].consultation_id, consultation_id)

    async def test_non_emergency_follow_up_does_not_clear_existing_emergency_or_symptom_values(self):
        consultation_id = "22222222-2222-4222-8222-222222222222"
        client = type("Client", (), {
            "get": AsyncMock(return_value=[{
                "id": consultation_id,
                "user_id": "patient",
                "chief_complaint": "Sesak berat",
                "urgency": "red",
                "is_emergency": True,
                "duration_days": 2,
                "pain_scale": 9,
            }]),
            "patch": AsyncMock(return_value=[]),
            "post": AsyncMock(return_value=[]),
        })()
        finding = SimpleNamespace(
            chief_complaint="Sekarang lebih baik",
            urgency=TriageUrgency.UNKNOWN,
            is_emergency=False,
            cited_guidelines=[],
            recommended_action="Pantau",
            duration_days=None,
            pain_scale=None,
        )

        result = await SupabaseTriageRepository(client).save_triage_session(
            "patient", finding, consultation_id
        )

        self.assertEqual(result, consultation_id)
        client.patch.assert_not_awaited()
        client.post.assert_not_awaited()

    async def test_unavailable_database_never_returns_fake_triage_session(self):
        client = type("Client", (), {"post": AsyncMock(return_value=[])})()
        repository = SupabaseTriageRepository(client)
        finding = type("Finding", (), {
            "chief_complaint": "Demam", "urgency": TriageUrgency.GREEN,
            "is_emergency": False, "cited_guidelines": [], "recommended_action": "Pantau",
            "duration_days": 1, "pain_scale": 2,
        })()
        self.assertIsNone(await repository.save_triage_session("user", finding))

    async def test_emergency_triage_instruction_survives_persistence_failure(self):
        repository = type("UnavailableTriageRepository", (), {
            "save_triage_session": AsyncMock(side_effect=RuntimeError("database offline")),
        })()
        use_case = EvaluateTriageUseCase(repository)

        result = await use_case.execute(TriageEvaluationInput(
            user_id="patient",
            chief_complaint="Saya sesak napas berat",
        ))

        self.assertTrue(result.is_emergency)
        self.assertEqual(result.urgency, TriageUrgency.RED)
        self.assertIn("119", result.emergency_instruction)
        self.assertIsNone(result.session_id)

    async def test_chat_without_saved_consultation_does_not_claim_history(self):
        triage = type("Triage", (), {"execute": AsyncMock(return_value=TriageEvaluationOutput(
            chief_complaint="Demam", urgency=TriageUrgency.GREEN, is_emergency=False,
            emergency_instruction=None, cited_guidelines=[], recommended_action="Pantau", session_id=None,
        ))})()
        knowledge = type("Knowledge", (), {
            "get_consultation_messages": AsyncMock(return_value=[]),
            "save_chat_message": AsyncMock(),
            "match_guidelines": AsyncMock(return_value=[]),
        })()
        ai = type("AI", (), {"generate_embedding": lambda self, text: [0.0] * 768})()
        use_case = ConductClinicalChatUseCase(triage, knowledge, object(), ai)
        result = await use_case.execute(ClinicalChatInput(user_id="user", message="Saya demam"))
        self.assertIsNone(result.consultation_id)
        self.assertFalse(result.conversation_persisted)
        self.assertIn("panduan triase awal", result.reply)
        self.assertIn("Langkah aman sementara di rumah", result.reply)
        self.assertNotIn("Model AI sedang tidak tersedia", result.reply)
        knowledge.save_chat_message.assert_not_awaited()


if __name__ == "__main__":
    unittest.main()
