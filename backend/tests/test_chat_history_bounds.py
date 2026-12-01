import os
import sys
import unittest
import httpx
from unittest.mock import AsyncMock

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from app.infrastructure.database.supabase_knowledge_repository import SupabaseKnowledgeRepository
from app.core.errors import ThirdPartyServiceError


class ChatHistoryBoundsTests(unittest.IsolatedAsyncioTestCase):
    async def test_chat_save_keeps_text_available_during_metadata_column_rollout(self):
        request = httpx.Request("POST", "https://db.example/rest/v1/consultation_messages")
        response = httpx.Response(400, request=request, json={
            "code": "PGRST204", "message": "Could not find the 'interaction_metadata' column",
        })
        client = type("Client", (), {})()
        client.post = AsyncMock(side_effect=[
            httpx.HTTPStatusError("missing column", request=request, response=response),
            [{"id": "saved-message"}],
        ])
        saved = await SupabaseKnowledgeRepository(client).save_chat_message(
            "session", "ai", "Jawaban aman", [], {"follow_up_questions": []},
        )
        self.assertEqual(saved, "saved-message")
        self.assertIn("interaction_metadata", client.post.await_args_list[0].args[1][0])
        self.assertNotIn("interaction_metadata", client.post.await_args_list[1].args[1][0])

    async def test_latest_history_lookup_is_scoped_to_authenticated_owner(self):
        user_id = "b6a04abe-9ca5-4b22-a126-3b230cb5f670"
        consultation_id = "701ff5f7-a6e0-45b9-aef5-519928dfdd6e"
        client = type("Client", (), {})()
        client.get = AsyncMock(return_value=[{
            "consultation_id": consultation_id,
            "consultations": {"user_id": user_id},
        }])

        result = await SupabaseKnowledgeRepository(client).get_latest_consultation_id(user_id)

        self.assertEqual(result, consultation_id)
        params = client.get.await_args.kwargs["params"]
        self.assertEqual(params["consultations.user_id"], f"eq.{user_id}")
        self.assertEqual(params["limit"], "1")

    async def test_latest_history_rejects_unverified_owner_or_malformed_id(self):
        user_id = "b6a04abe-9ca5-4b22-a126-3b230cb5f670"
        client = type("Client", (), {})()
        client.get = AsyncMock(return_value=[{
            "consultation_id": "not-a-uuid",
            "consultations": {"user_id": "different-user"},
        }])
        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseKnowledgeRepository(client).get_latest_consultation_id(user_id)

    async def test_unconfigured_latest_history_is_not_reported_as_empty(self):
        client = type("Client", (), {"is_configured": False})()
        client.get = AsyncMock(return_value=[])
        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseKnowledgeRepository(client).get_latest_consultation_id(
                "b6a04abe-9ca5-4b22-a126-3b230cb5f670"
            )
        client.get.assert_not_awaited()

    async def test_fetches_only_latest_twelve_turns_and_returns_chronological_order(self):
        client = type("Client", (), {})()
        client.get = AsyncMock(return_value=[
            {"id": "new", "consultation_id": "session", "sender": "ai", "message_text": "new", "created_at": "2026-11-10T10:00:00Z"},
            {"id": "old", "consultation_id": "session", "sender": "user", "message_text": "old", "created_at": "2026-11-10T09:59:00Z"},
        ])
        messages = await SupabaseKnowledgeRepository(client).get_consultation_messages("session")

        self.assertEqual([message.id for message in messages], ["old", "new"])
        self.assertEqual(client.get.await_args.kwargs["params"]["limit"], "12")
        self.assertEqual(client.get.await_args.kwargs["params"]["order"], "created_at.desc")

    async def test_follow_up_metadata_survives_repository_and_history_response(self):
        from types import SimpleNamespace
        from app.domain.entities.clinical_chat_session_status import ClinicalChatSessionStatus
        from app.domain.entities.triage import TriageUrgency
        from app.presentation.api.v1.schemas.chat_schemas import ChatHistoryResponse

        client = type("Client", (), {})()
        client.get = AsyncMock(return_value=[{
            "id": "message-1", "consultation_id": "session", "sender": "ai",
            "message_text": "Saya perlu informasi tambahan.",
            "created_at": "2026-11-10T10:00:00Z",
            "interaction_metadata": {
                "follow_up_questions": [{
                    "id": "duration", "question": "Sudah berapa lama?",
                    "options": ["Hari ini", "Lebih lama"], "allow_custom": True,
                    "input_type": "duration",
                }],
                "suggested_actions": [],
                "deepen_round": 1,
            },
        }])
        messages = await SupabaseKnowledgeRepository(client).get_consultation_messages("session")
        response = ChatHistoryResponse.from_history(SimpleNamespace(
            consultation_id="session", messages=messages,
            status=ClinicalChatSessionStatus(TriageUrgency.UNKNOWN, False),
        ))
        self.assertEqual(response.messages[0].follow_up_questions[0].id, "duration")
        self.assertEqual(response.messages[0].deepen_round, 1)

    async def test_rejects_rows_with_missing_sender_instead_of_calling_them_user(self):
        client = type("Client", (), {})()
        client.get = AsyncMock(return_value=[{
            "id": "m1", "consultation_id": "session", "message_text": "teks", "created_at": "2026-11-10T10:00:00Z"
        }])
        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseKnowledgeRepository(client).get_consultation_messages("session")

    async def test_unconfigured_storage_is_not_reported_as_empty_history(self):
        client = type("Client", (), {"is_configured": False})()
        client.get = AsyncMock(return_value=[])
        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseKnowledgeRepository(client).get_consultation_messages("session")
        client.get.assert_not_awaited()

    async def test_consultation_status_is_owner_scoped_and_restores_emergency_instruction(self):
        from app.domain.entities.triage import TriageUrgency

        user_id = "b6a04abe-9ca5-4b22-a126-3b230cb5f670"
        consultation_id = "701ff5f7-a6e0-45b9-aef5-519928dfdd6e"
        client = type("Client", (), {})()
        client.get = AsyncMock(return_value=[{
            "id": consultation_id,
            "user_id": user_id,
            "urgency": "red",
            "is_emergency": True,
            "soap_note": {"plan": "Hubungi 119 sekarang."},
        }])

        status = await SupabaseKnowledgeRepository(client).get_consultation_status(
            consultation_id, user_id
        )

        self.assertEqual(status.urgency, TriageUrgency.RED)
        self.assertTrue(status.is_emergency)
        self.assertEqual(status.emergency_instruction, "Hubungi 119 sekarang.")
        self.assertEqual(client.get.await_args.kwargs["params"]["user_id"], f"eq.{user_id}")

    async def test_consultation_status_preserves_red_flag_when_legacy_fields_disagree(self):
        user_id = "b6a04abe-9ca5-4b22-a126-3b230cb5f670"
        consultation_id = "701ff5f7-a6e0-45b9-aef5-519928dfdd6e"
        client = type("Client", (), {})()
        client.get = AsyncMock(return_value=[{
            "id": consultation_id,
            "user_id": user_id,
            "urgency": "red",
            "is_emergency": False,
        }])

        status = await SupabaseKnowledgeRepository(client).get_consultation_status(
            consultation_id, user_id
        )
        self.assertTrue(status.is_emergency)
        self.assertEqual(status.urgency.value, "red")


if __name__ == "__main__":
    unittest.main()
